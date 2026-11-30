"""Auth + profile endpoints."""
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from ..database import get_db
from ..deps import current_user
from ..errors import DomainError
from ..models import User
from ..schemas import LoginIn, ProfileUpdate, RegisterIn
from ..security import create_token, hash_password, verify_password
from ..services.profile import profile_dict

router = APIRouter(tags=["auth"])


@router.post("/auth/register")
def register(body: RegisterIn, db: Session = Depends(get_db)):
    if db.query(User).filter(User.email == body.email.lower()).first():
        raise DomainError("That email is already registered.", 400)
    user = User(
        email=body.email.lower(),
        password_hash=hash_password(body.password),
        name=(body.name or "").strip() or None,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return {"token": create_token(user.id)}


@router.post("/auth/login")
def login(body: LoginIn, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == body.email.lower()).first()
    if not user or not verify_password(body.password, user.password_hash):
        raise DomainError("Invalid email or password.", 401)
    return {"token": create_token(user.id)}


@router.get("/auth/me")
def me(user: User = Depends(current_user)):
    return profile_dict(user)


@router.put("/auth/profile")
def update_profile(
    body: ProfileUpdate,
    user: User = Depends(current_user),
    db: Session = Depends(get_db),
):
    for k, v in body.model_dump(exclude_unset=True).items():
        setattr(user, k, v)
    db.commit()
    db.refresh(user)
    return profile_dict(user)