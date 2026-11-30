"""Domain errors surfaced as structured HTTP responses."""
from fastapi import Request
from fastapi.responses import JSONResponse


class DomainError(Exception):
    """Business-rule error. Rendered by the global exception handler."""

    def __init__(self, detail: str, status: int = 400):
        super().__init__(detail)
        self.detail = detail
        self.status = status


class LLMUnavailable(DomainError):
    """The LLM endpoint is unavailable or rate-limited."""

    def __init__(self, detail: str = "AI is busy, try again in a minute."):
        super().__init__(detail, status=503)


async def domain_error_handler(_: Request, exc: DomainError):
    return JSONResponse(status_code=exc.status, content={"detail": exc.detail})