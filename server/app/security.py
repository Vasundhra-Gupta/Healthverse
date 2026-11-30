"""Password hashing, JWT issuing/verification, and AES-GCM encryption."""
import base64
import os
from pathlib import Path

import bcrypt
import jwt
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

from .config import get_settings

settings = get_settings()

# ─── Passwords ─────────────────────────────────────────────
def hash_password(plain: str) -> str:
    return bcrypt.hashpw(plain.encode(), bcrypt.gensalt()).decode()


def verify_password(plain: str, hashed: str) -> bool:
    try:
        return bcrypt.checkpw(plain.encode(), hashed.encode())
    except ValueError:
        return False


# ─── JWT ───────────────────────────────────────────────────
def create_token(user_id: int) -> str:
    import time

    payload = {"sub": str(user_id), "exp": int(time.time()) + settings.token_minutes * 60}
    return jwt.encode(payload, settings.jwt_secret, algorithm="HS256")


def decode_token(token: str) -> int | None:
    try:
        payload = jwt.decode(token, settings.jwt_secret, algorithms=["HS256"])
        return int(payload["sub"])
    except (jwt.PyJWTError, KeyError, ValueError):
        return None


# ─── AES-256-GCM ───────────────────────────────────────────
class Crypto:
    """Encrypt/decrypt strings with AES-256-GCM. Nonce is prepended, output is base64."""

    _DEV_KEY_PATH = Path("./aes_key_dev")

    def __init__(self, key_b64: str | None = None):
        key_b64 = key_b64 or settings.aes_key_b64
        if not key_b64:
            key_b64 = self._load_or_create_dev_key()
        self._key = base64.b64decode(key_b64)
        if len(self._key) != 32:
            raise ValueError("AES key must be 32 bytes (base64-encoded)")
        self._aead = AESGCM(self._key)

    def _load_or_create_dev_key(self) -> str:
        if self._DEV_KEY_PATH.exists():
            return self._DEV_KEY_PATH.read_text().strip()
        key = os.urandom(32)
        b64 = base64.b64encode(key).decode()
        self._DEV_KEY_PATH.write_text(b64)
        self._DEV_KEY_PATH.chmod(0o600)
        return b64

    def encrypt(self, plain: str | None) -> str | None:
        if plain is None:
            return None
        nonce = os.urandom(12)
        ct = self._aead.encrypt(nonce, plain.encode(), None)
        return base64.b64encode(nonce + ct).decode()

    def decrypt(self, token: str | None) -> str | None:
        if token is None:
            return None
        raw = base64.b64decode(token)
        nonce, ct = raw[:12], raw[12:]
        return self._aead.decrypt(nonce, ct, None).decode()


crypto = Crypto()