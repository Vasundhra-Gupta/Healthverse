"""Lab report upload/list/detail/delete."""
import io
import json
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, File, Form, UploadFile
from sqlalchemy.orm import Session

from ..database import get_db
from ..deps import current_user, get_offset
from ..errors import DomainError
from ..models import Document, Metric, User
from ..security import crypto
from ..services import guardrails, lab_parser, ocr
from ..services.context import build_context
from ..services.llm import llm
from ..services.vector_store import VectorStore

router = APIRouter(tags=["documents"])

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
    if rd > datetime.now(timezone.utc):
        raise DomainError("report_date cannot be in the future.", 422)

    raw = await file.read()
    if not raw:
        raise DomainError("Empty file.", 400)
    text = ocr.extract_text(file.filename or "report.txt", raw)
    if not text.strip():
        raise DomainError("Could not read any text from this file.", 422)

    metrics = lab_parser.parse(text)

    doc = Document(
        user_id=user.id,
        filename=file.filename or "report",
        text_enc=crypto.encrypt(text),
        report_date=rd,
    )
    db.add(doc)
    db.commit()
    db.refresh(doc)

    for pm in metrics:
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

    try:
        ctx = build_context(db, user, "report summary", offset)
        summary = llm.ask(SUMMARY_PROMPT.format(context=ctx, text=text[:4000]))
        summary, _ = guardrails.apply(summary)
    except Exception:
        summary = "Summary unavailable — but your report values were stored."

    doc.summary_enc = crypto.encrypt(summary)
    db.commit()

    try:
        VectorStore(db).add_document(user.id, doc.id, text)
    except Exception:
        pass

    return {
        "id": doc.id,
        "filename": doc.filename,
        "date": rd.strftime("%Y-%m-%d"),
        "summary": summary,
        "metrics": [
            {"name": m.name, "value": m.value, "unit": m.unit,
             "status": m.status, "low": m.low, "high": m.high}
            for m in db.query(Metric).filter(Metric.document_id == doc.id).all()
        ],
    }


@router.get("/documents")
def list_documents(user: User = Depends(current_user), db: Session = Depends(get_db)):
    docs = (
        db.query(Document)
        .filter(Document.user_id == user.id)
        .order_by(Document.report_date.desc())
        .all()
    )
    out = []
    for d in docs:
        out.append({
            "id": d.id,
            "filename": d.filename,
            "date": d.report_date.strftime("%Y-%m-%d"),
            "summary": crypto.decrypt(d.summary_enc) or "",
            "metrics": [
                {"name": m.name, "value": m.value, "unit": m.unit,
                 "status": m.status, "low": m.low, "high": m.high}
                for m in d.metrics
            ],
        })
    return out


@router.delete("/documents/{doc_id}")
def delete_document(
    doc_id: int, user: User = Depends(current_user), db: Session = Depends(get_db)
):
    doc = db.query(Document).filter(Document.id == doc_id, Document.user_id == user.id).first()
    if not doc:
        raise DomainError("Report not found", 404)
    db.delete(doc)
    db.commit()
    return {"ok": True}