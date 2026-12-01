"""Password hashing, JWT issuing/verification, and AES-GCM encryption."""
import base64
import binascii
import logging
import os
import time
from pathlib import Path

import bcrypt
import jwt
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

from .config import get_settings

settings = get_settings()
logger = logging.getLogger("healthverse.security")

if settings.jwt_secret in ("", "dev-only-change-me"):
    logger.warning("JWT_SECRET is not set — using an insecure development secret.")


# ─── Passwords ─────────────────────────────────────────────
def hash_password(plain: str) -> str:
    # bcrypt only uses the first 72 bytes; newer bcrypt versions raise instead of truncating
    return bcrypt.hashpw(plain.encode()[:72], bcrypt.gensalt()).decode()


def verify_password(plain: str, hashed: str) -> bool:
    try:
        return bcrypt.checkpw(plain.encode()[:72], hashed.encode())
    except ValueError:
        return False


# ─── JWT ───────────────────────────────────────────────────
def create_token(user_id: int) -> str:
    payload = {"sub": str(user_id), "exp": int(time.time()) + settings.token_minutes * 60}
    return jwt.encode(payload, settings.jwt_secret, algorithm="HS256")


def decode_token(token: str) -> int | None:
    try:
        payload = jwt.decode(token, settings.jwt_secret, algorithms=["HS256"])
        return int(payload["sub"])
    except (jwt.PyJWTError, KeyError, ValueError):
        return None


# ─── AES-256-GCM ───────────────────────────────────────────
def _decode_key(value: str) -> bytes | None:
    """Accept a 32-byte key as base64 (preferred) or as 64 hex characters."""
    value = (value or "").strip()
    if not value:
        return None
    if len(value) == 64:
        try:
            return bytes.fromhex(value)
        except ValueError:
            pass
    try:
        key = base64.b64decode(value, validate=True)
    except (binascii.Error, ValueError):
        return None
    return key if len(key) == 32 else None


class Crypto:
    """Encrypt/decrypt strings with AES-256-GCM. Nonce is prepended, output is base64."""

    _DEV_KEY_PATH = Path("./aes_key_dev")

    def __init__(self, key_b64: str | None = None):
        configured = key_b64 or settings.aes_key_b64
        key = _decode_key(configured)
        if configured and key is None:
            raise ValueError(
                "AES_KEY_B64 must be 32 random bytes, base64-encoded "
                "(python -c \"import os,base64;print(base64.b64encode(os.urandom(32)).decode())\")"
            )
        if key is None:
            key = self._load_or_create_dev_key()
        self._aead = AESGCM(key)

    def _load_or_create_dev_key(self) -> bytes:
        if self._DEV_KEY_PATH.exists():
            key = _decode_key(self._DEV_KEY_PATH.read_text())
            if key is not None:
                return key
            logger.warning("aes_key_dev was empty or invalid — generating a new dev key.")
        key = os.urandom(32)
        self._DEV_KEY_PATH.write_text(base64.b64encode(key).decode())
        try:
            self._DEV_KEY_PATH.chmod(0o600)
        except OSError:
            pass
        logger.warning("No AES_KEY_B64 set — using ./aes_key_dev (development only).")
        return key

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
