"""Chat: guardrails → context → LLM → guardrails → store."""
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from ..database import get_db
from ..deps import current_user, get_offset
from ..models import ChatMessage, User
from ..schemas import ChatIn
from ..security import crypto
from ..services import guardrails
from ..services.context import build_context
from ..services.llm import BASE_SYSTEM, llm
from ..timeutil import to_iso_z

router = APIRouter(tags=["chat"])


def _msgs(db: Session, user_id: int, limit: int = 10) -> list[dict]:
    rows = (
        db.query(ChatMessage)
        .filter(ChatMessage.user_id == user_id)
        .order_by(ChatMessage.created_at.desc(), ChatMessage.id.desc())
        .limit(limit)
        .all()
    )
    rows.reverse()
    return [{"role": r.role, "content": crypto.decrypt(r.content_enc) or ""} for r in rows]


@router.post("/chat")
def chat(
    body: ChatIn,
    user: User = Depends(current_user),
    db: Session = Depends(get_db),
    offset: int = Depends(get_offset),
):
    verdict = guardrails.check_input(body.message)
    if verdict["level"] in ("emergency", "crisis"):
        db.add(ChatMessage(user_id=user.id, role="user", content_enc=crypto.encrypt(body.message)))
        db.add(ChatMessage(user_id=user.id, role="assistant", content_enc=crypto.encrypt(verdict["reply"])))
        db.commit()
        return {
            "reply": verdict["reply"],
            "safety": {"level": verdict["level"], "flags": verdict["flags"]},
        }

    ctx = build_context(db, user, body.message, offset)
    history = _msgs(db, user.id)
    prompt = f"Context:\n{ctx}\n\nUser question:\n{body.message}"
    reply = llm.ask(prompt, history=history, system=BASE_SYSTEM)

    if reply.startswith("[AI"):
        return {"reply": "The AI is busy right now. Please try again in a minute.",
                "safety": {"level": "error", "flags": []}}

    reply, flags = guardrails.apply(reply)

    db.add(ChatMessage(user_id=user.id, role="user", content_enc=crypto.encrypt(body.message)))
    db.add(ChatMessage(user_id=user.id, role="assistant", content_enc=crypto.encrypt(reply)))
    db.commit()

    return {
        "reply": reply,
        "safety": {"level": "filtered" if flags else "ok", "flags": flags},
    }


@router.get("/chat/history")
def history(
    limit: int = 200,
    user: User = Depends(current_user),
    db: Session = Depends(get_db),
):
    rows = (
        db.query(ChatMessage)
        .filter(ChatMessage.user_id == user.id)
        .order_by(ChatMessage.created_at.desc(), ChatMessage.id.desc())
        .limit(max(1, min(limit, 500)))
        .all()
    )
    rows.reverse()
    out, last_user_level = [], "ok"
    for r in rows:
        content = crypto.decrypt(r.content_enc) or ""
        item = {
            "id": r.id,
            "role": r.role,
            "content": content,
            "created_at": to_iso_z(r.created_at),
        }
        if r.role == "user":
            # Re-run the deterministic check so emergency/crisis replies keep
            # their safety styling after a reload.
            last_user_level = guardrails.check_input(content)["level"]
        elif last_user_level in ("emergency", "crisis"):
            item["safety"] = {"level": last_user_level, "flags": [last_user_level]}
            last_user_level = "ok"
        out.append(item)
    return out


@router.delete("/chat/history")
def clear(user: User = Depends(current_user), db: Session = Depends(get_db)):
    db.query(ChatMessage).filter(ChatMessage.user_id == user.id).delete()
    db.commit()
    return {"ok": True}