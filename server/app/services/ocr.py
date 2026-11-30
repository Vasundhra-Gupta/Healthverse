"""Extract text from PDFs, images (OCR), and plain text files."""
import io

import pytesseract
from PIL import Image
from pypdf import PdfReader

from ..errors import DomainError


def extract_text(filename: str, data: bytes) -> str:
    name = (filename or "").lower()
    if name.endswith(".pdf"):
        try:
            reader = PdfReader(io.BytesIO(data))
            return "\n".join((page.extract_text() or "") for page in reader.pages)
        except Exception as e:
            raise DomainError(f"Could not read PDF: {e}", 400)
    if name.endswith((".png", ".jpg", ".jpeg", ".webp")):
        try:
            img = Image.open(io.BytesIO(data))
            return pytesseract.image_to_string(img)
        except pytesseract.TesseractNotFoundError:
            raise DomainError(
                "OCR is not available on this server. Install Tesseract or upload a PDF.", 400
            )
        except Exception as e:
            raise DomainError(f"Could not read image: {e}", 400)
    if name.endswith(".txt"):
        try:
            return data.decode("utf-8", errors="replace")
        except Exception:
            raise DomainError("Could not decode text file.", 400)
    raise ValueError(f"Unsupported file type: {filename}")