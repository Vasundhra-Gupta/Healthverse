"""Offline-friendly hashing embeddings + FAISS (or numpy) top-k search."""
import json
import re
from hashlib import sha256

import numpy as np
from sqlalchemy.orm import Session

from ..models import Chunk
from ..security import crypto

DIM = 512


def _hash_bucket(term: str) -> tuple[int, float]:
    h = sha256(term.encode("utf-8")).digest()
    idx = int.from_bytes(h[:4], "big") % DIM
    sign = 1.0 if h[4] & 1 else -1.0
    return idx, sign


def embed(text: str) -> list[float]:
    """Hashing embedding: unigrams + bigrams, L2-normalised."""
    tokens = re.findall(r"[a-z0-9]+", text.lower())
    vec = np.zeros(DIM, dtype=np.float32)
    for tok in tokens:
        i, s = _hash_bucket(tok)
        vec[i] += s
    for a, b in zip(tokens, tokens[1:]):
        i, s = _hash_bucket(f"{a}_{b}")
        vec[i] += s * 0.5
    n = np.linalg.norm(vec)
    if n > 0:
        vec = vec / n
    return vec.tolist()


def chunk_text(text: str, max_chars: int = 600) -> list[str]:
    paragraphs = [p.strip() for p in text.split("\n\n") if p.strip()]
    chunks, buf = [], ""
    for p in paragraphs:
        if len(buf) + len(p) + 2 <= max_chars:
            buf = f"{buf}\n\n{p}" if buf else p
        else:
            if buf:
                chunks.append(buf)
            buf = p
    if buf:
        chunks.append(buf)
    return chunks or [text[:max_chars]]


class VectorStore:
    def __init__(self, db: Session):
        self.db = db

    def add_document(self, user_id: int, document_id: int, text: str) -> None:
        for piece in chunk_text(text):
            self.db.add(Chunk(
                user_id=user_id,
                document_id=document_id,
                text_enc=crypto.encrypt(piece),
                embedding=json.dumps(embed(piece)),
            ))
        self.db.commit()

    def search(self, user_id: int, query: str, top_k: int = 4) -> list[str]:
        rows = self.db.query(Chunk).filter(Chunk.user_id == user_id).all()
        if not rows:
            return []
        q = np.array(embed(query), dtype=np.float32)
        if not np.any(q):
            return []
        mat = np.array([json.loads(r.embedding) for r in rows], dtype=np.float32)
        scores = mat @ q  # already L2-normalised
        try:
            import faiss
            index = faiss.IndexFlatIP(DIM)
            index.add(mat)
            _, idxs = index.search(q[None, :], min(top_k, len(rows)))
            top = [rows[i] for i in idxs[0] if 0 <= i < len(rows)]
        except Exception:
            top = [rows[i] for i in np.argsort(-scores)[:top_k]]
        return [crypto.decrypt(r.text_enc) or "" for r in top][:top_k]