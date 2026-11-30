"""FastAPI dependencies: auth user, timezone offset."""
from fastapi import Depends, Header, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from .config import get_settings
from .database import get_db
from .models import User
from .security import decode_token

bearer = HTTPBearer(auto_error=False)
settings = get_settings()


def current_user(
    creds: HTTPAuthorizationCredentials | None = Depends(bearer),
    db: Session = Depends(get_db),
) -> User:
    if creds is None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Not authenticated")
    user_id = decode_token(creds.credentials)
    if user_id is None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Invalid token")
    user = db.get(User, user_id)
    if user is None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "User not found")
    return user


def get_offset(
    x_tz_offset: str | None = Header(default=None, alias="X-TZ-Offset"),
) -> int:
    """Return minutes east of UTC, clamped to ±840."""
    try:
        v = int(x_tz_offset) if x_tz_offset is not None else settings.default_tz_offset_minutes
    except ValueError:
        v = settings.default_tz_offset_minutes
    return max(-840, min(840, v))