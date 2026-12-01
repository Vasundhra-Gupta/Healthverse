"""Auth + profile endpoints."""
import time
from collections import defaultdict, deque

from fastapi import APIRouter, Depends, Request
from sqlalchemy.orm import Session

from ..database import get_db
from ..deps import current_user
from ..errors import DomainError
from ..models import User
from ..schemas import LoginIn, ProfileUpdate, RegisterIn
from ..security import create_token, hash_password, verify_password
from ..services.profile import profile_dict

router = APIRouter(tags=["auth"])

# Tiny in-memory throttle: 10 failed logins per 10 minutes per email+IP.
_FAILS: dict[str, deque] = defaultdict(deque)
_WINDOW, _MAX_FAILS = 600, 10


def _throttle_key(request: Request, email: str) -> str:
    ip = request.client.host if request.client else "?"
    return f"{ip}|{email}"


def _check_throttle(key: str) -> None:
    q = _FAILS[key]
    now = time.time()
    while q and now - q[0] > _WINDOW:
        q.popleft()
    if len(q) >= _MAX_FAILS:
        raise DomainError("Too many attempts. Wait a few minutes and try again.", 429)


@router.post("/auth/register")
def register(body: RegisterIn, db: Session = Depends(get_db)):
    email = body.email.lower().strip()
    if db.query(User).filter(User.email == email).first():
        raise DomainError("That email is already registered.", 400)
    user = User(
        email=email,
        password_hash=hash_password(body.password),
        name=(body.name or "").strip()[:80] or None,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return {"token": create_token(user.id)}


@router.post("/auth/login")
def login(body: LoginIn, request: Request, db: Session = Depends(get_db)):
    email = body.email.lower().strip()
    key = _throttle_key(request, email)
    _check_throttle(key)
    user = db.query(User).filter(User.email == email).first()
    if not user or not verify_password(body.password, user.password_hash):
        _FAILS[key].append(time.time())
        raise DomainError("Invalid email or password.", 401)
    _FAILS.pop(key, None)
    return {"token": create_token(user.id)}


@router.get("/auth/me")
def me(user: User = Depends(current_user)):
    return profile_dict(user)


@router.get("/auth/profile")
def get_profile(user: User = Depends(current_user)):
    """Same as /auth/me — the frontend reads the profile from here."""
    return profile_dict(user)


@router.put("/auth/profile")
def update_profile(
    body: ProfileUpdate,
    user: User = Depends(current_user),
    db: Session = Depends(get_db),
):
    for k, v in body.model_dump(exclude_unset=True).items():
        if isinstance(v, str):
            v = v.strip() or None
        if k == "activity_level" and v is None:
            v = "light"
        setattr(user, k, v)
    db.commit()
    db.refresh(user)
    return profile_dict(user)
