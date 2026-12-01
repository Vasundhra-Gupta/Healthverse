"""Provider-agnostic LLM wrapper around OpenAI's client."""
import json
import logging
import re
import time

from openai import OpenAI

from ..config import get_settings
from ..errors import DomainError, LLMUnavailable

settings = get_settings()
logger = logging.getLogger("healthverse.llm")

BASE_SYSTEM = (
    "You are HealthVerse, a warm, careful, educational health coach. "
    "You are not a doctor. Never diagnose, never prescribe or change medication, "
    "never tell the user to stop medication. If the user describes urgent symptoms, "
    "tell them to seek urgent care. Answer in clean Markdown under ~350 words. "
    "Be encouraging, brief and honest. Use the user's own data when provided."
)

RETRY_STATUS = {429, 500, 502, 503, 504}
RETRY_SLEEPS = [2, 4, 6]


class LLMService:
    """Small OOP wrapper around an OpenAI-compatible endpoint."""

    def __init__(self):
        self._client = OpenAI(
            base_url=settings.llm_base_url,
            api_key=settings.llm_api_key or "ollama",
            timeout=settings.llm_timeout_seconds,
            max_retries=0,  # we retry ourselves below
        )

    # ─── internal ─────────────────────────────────────────
    def _complete(self, messages, max_tokens: int, vision: bool = False,
                  fast: bool = False) -> str:
        models = (
            [settings.effective_vision_model, settings.llm_fallback_model]
            if vision
            else [settings.llm_model, settings.llm_fallback_model]
        )
        # de-dupe while preserving order
        seen, ordered = set(), []
        for m in models:
            if m and m not in seen:
                ordered.append(m)
                seen.add(m)

        last_err: Exception | None = None
        rate_limited = False
        for model in ordered:
            sleeps = [0] if fast else [0] + RETRY_SLEEPS
            for sleep_s in sleeps:
                if sleep_s:
                    time.sleep(sleep_s)
                try:
                    resp = self._client.chat.completions.create(
                        model=model,
                        messages=messages,
                        max_tokens=max_tokens,
                        temperature=0.4,
                    )
                    if not resp.choices:
                        raise LLMUnavailable("The AI returned an empty answer.")
                    return resp.choices[0].message.content or ""
                except LLMUnavailable as e:
                    last_err = e
                    break
                except Exception as e:  # noqa: BLE001
                    last_err = e
                    status = getattr(e, "status_code", None) or getattr(e, "status", None)
                    if status in RETRY_STATUS:
                        rate_limited = rate_limited or status == 429
                        continue
                    break  # non-retryable for this model
        logger.warning("LLM call failed: %s", last_err)
        msg = ("AI is busy, try again in a minute." if rate_limited
               else "The AI is unavailable right now. Try again in a minute.")
        raise LLMUnavailable(msg)

    @staticmethod
    def _image_part(b64: str, mime: str = "image/jpeg") -> dict:
        return {"type": "image_url", "image_url": {"url": f"data:{mime};base64,{b64}"}}

    @staticmethod
    def _strip_code_fences(text: str) -> str:
        text = text.strip()
        if text.startswith("```"):
            text = re.sub(r"^```[a-zA-Z]*\n", "", text)
            text = re.sub(r"\n```$", "", text)
        return text

    @staticmethod
    def _extract_json(text: str) -> str:
        lo = text.find("{")
        hi = text.rfind("}")
        if lo == -1 or hi == -1 or hi < lo:
            raise DomainError("The AI returned an unreadable answer. Try again.", 502)
        return text[lo : hi + 1]

    # ─── public ───────────────────────────────────────────
    def ask(self, prompt: str, *, history: list[dict] | None = None,
            system: str | None = None, images: list[dict] | None = None,
            max_tokens: int = 3000, raise_on_error: bool = False) -> str:
        """Plain-text answer. On failure returns an "[AI unavailable] ..." string,
        or raises LLMUnavailable when raise_on_error=True."""
        msgs: list[dict] = [{"role": "system", "content": system or BASE_SYSTEM}]
        if history:
            msgs.extend(history)
        content: list[dict] | str
        if images:
            content = [{"type": "text", "text": prompt}, *images]
        else:
            content = prompt
        msgs.append({"role": "user", "content": content})
        try:
            return self._complete(msgs, max_tokens, vision=bool(images))
        except LLMUnavailable:
            if raise_on_error:
                raise
            return "[AI unavailable] The AI is busy right now. Please try again in a minute."

    def ask_json(self, prompt: str, *, system: str | None = None,
                 images: list[dict] | None = None, max_tokens: int = 2500,
                 fast: bool = False) -> dict:
        sys_msg = (
            (system or BASE_SYSTEM)
            + " Return ONE valid JSON object only. No prose, no code fences."
        )
        content: list[dict] | str
        if images:
            content = [{"type": "text", "text": prompt}, *images]
        else:
            content = prompt
        msgs = [
            {"role": "system", "content": sys_msg},
            {"role": "user", "content": content},
        ]
        text = self._complete(msgs, max_tokens, vision=bool(images), fast=fast)
        cleaned = self._strip_code_fences(text)
        cleaned = self._extract_json(cleaned)
        try:
            data = json.loads(cleaned)
        except json.JSONDecodeError as e:
            raise DomainError(f"The AI returned an unreadable answer. ({e})", 502)
        if not isinstance(data, dict):
            raise DomainError("The AI returned an unreadable answer. Try again.", 502)
        return data


llm = LLMService()