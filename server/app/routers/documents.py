"""Lab report upload/list/detail/delete."""
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, File, Form, UploadFile
from sqlalchemy.orm import Session

from ..config import get_settings
from ..database import get_db
from ..deps import current_user, get_offset
from ..errors import DomainError
from ..models import Chunk, Document, Metric, User
from ..security import crypto
from ..services import guardrails, lab_parser, ocr
from ..services.context import build_context
from ..services.llm import llm
from ..services.vector_store import VectorStore
from ..timeutil import local_now

router = APIRouter(tags=["documents"])
settings = get_settings()

SUMMARY_PROMPT = """TASK:REPORT_SUMMARY

User context:
{context}

Report text:
{text}

Write a Markdown summary with these sections:
- Overview (1–2 sentences)
- Key findings (bullet list)
- What it may mean (educational only, no diagnosis)
- Lifestyle tips (bullet list, specific)
- Questions for your doctor (bullet list)

Keep it under 300 words, warm and clear."""


def _metric_dict(m: Metric) -> dict:
    return {"name": m.name, "value": m.value, "unit": m.unit,
            "status": m.status, "low": m.low, "high": m.high}


def _fallback_summary(metrics: list[Metric]) -> str:
    if not metrics:
        return ("Your report was saved, but I couldn't find any lab values I recognise "
                "(like LDL, HbA1c or vitamin D). The AI summary is unavailable right now.")
    out_of_range = [m for m in metrics if m.status != "normal"]
    lines = ["## Overview",
             f"I found {len(metrics)} lab value{'s' if len(metrics) != 1 else ''}; "
             f"{len(out_of_range)} {'is' if len(out_of_range) == 1 else 'are'} outside the usual range.",
             "", "## Key findings"]
    for m in metrics:
        rng = f"{m.low:g}–{m.high:g}" if m.low is not None and m.high is not None else "—"
        lines.append(f"- **{m.name.title()}**: {m.value:g} {m.unit} ({m.status}, usual {rng})")
    lines += ["", "## Questions for your doctor",
              "- Which of these values matter most for me, and when should I re-test?",
              "", "_AI summary unavailable right now — values above come straight from your report._"]
    return "\n".join(lines)


def _doc_dict(d: Document, metrics: list[Metric] | None = None) -> dict:
    try:
        summary = crypto.decrypt(d.summary_enc) or ""
    except Exception:  # noqa: BLE001
        summary = ""
    return {
        "id": d.id,
        "filename": d.filename,
        "date": d.report_date.strftime("%Y-%m-%d"),
        "summary": summary,
        "metrics": [_metric_dict(m) for m in (metrics if metrics is not None else d.metrics)],
    }


@router.post("/documents")
async def upload_document(
    file: UploadFile = File(...),
    report_date: str = Form(...),
    user: User = Depends(current_user),
    db: Session = Depends(get_db),
    offset: int = Depends(get_offset),
):
    try:
        rd = datetime.strptime(report_date, "%Y-%m-%d").replace(tzinfo=timezone.utc)
    except ValueError:
        raise DomainError("report_date must be YYYY-MM-DD.", 422)
    if rd.date() > local_now(offset).date():
        raise DomainError("report_date cannot be in the future.", 422)

    raw = await file.read()
    if not raw:
        raise DomainError("Empty file.", 400)
    if len(raw) > settings.max_report_mb * 1024 * 1024:
        raise DomainError(f"Max file size is {settings.max_report_mb} MB.", 413)
    text = ocr.extract_text(file.filename or "report.txt", raw)
    if not text.strip():
        raise DomainError("Could not read any text from this file.", 422)

    parsed = lab_parser.parse(text)

    doc = Document(
        user_id=user.id,
        filename=(file.filename or "report")[:255],
        text_enc=crypto.encrypt(text),
        report_date=rd,
    )
    db.add(doc)
    db.commit()
    db.refresh(doc)

    for pm in parsed:
        db.add(Metric(
            document_id=doc.id,
            user_id=user.id,
            name=pm.name,
            value=pm.value,
            unit=pm.unit,
            low=pm.low,
            high=pm.high,
            status=pm.status,
            recorded_at=rd,
        ))
    db.commit()
    metrics = db.query(Metric).filter(Metric.document_id == doc.id).all()

    try:
        ctx = build_context(db, user, "report summary", offset)
        summary = llm.ask(SUMMARY_PROMPT.format(context=ctx, text=text[:4000]),
                          raise_on_error=True)
        summary, _ = guardrails.apply(summary)
    except Exception:  # noqa: BLE001
        summary = _fallback_summary(metrics)

    doc.summary_enc = crypto.encrypt(summary)
    db.commit()

    try:
        VectorStore(db).add_document(user.id, doc.id, text)
    except Exception:  # noqa: BLE001
        db.rollback()

    return _doc_dict(doc, metrics)


@router.get("/documents")
def list_documents(user: User = Depends(current_user), db: Session = Depends(get_db)):
    docs = (
        db.query(Document)
        .filter(Document.user_id == user.id)
        .order_by(Document.report_date.desc(), Document.id.desc())
        .all()
    )
    return [_doc_dict(d) for d in docs]


@router.get("/documents/{doc_id}")
def get_document(
    doc_id: int, user: User = Depends(current_user), db: Session = Depends(get_db)
):
    doc = db.query(Document).filter(Document.id == doc_id, Document.user_id == user.id).first()
    if not doc:
        raise DomainError("Report not found", 404)
    return _doc_dict(doc)


@router.delete("/documents/{doc_id}")
def delete_document(
    doc_id: int, user: User = Depends(current_user), db: Session = Depends(get_db)
):
    doc = db.query(Document).filter(Document.id == doc_id, Document.user_id == user.id).first()
    if not doc:
        raise DomainError("Report not found", 404)
    # Explicit deletes so nothing is left behind even if the DB ignores FK cascades
    db.query(Chunk).filter(Chunk.document_id == doc.id).delete()
    db.query(Metric).filter(Metric.document_id == doc.id).delete()
    db.delete(doc)
    db.commit()
    return {"ok": True}
