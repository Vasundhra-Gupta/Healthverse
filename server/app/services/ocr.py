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
            text = "\n".join((page.extract_text() or "") for page in reader.pages[:30])
        except Exception:
            raise DomainError("Could not read that PDF. Is it password-protected or damaged?", 400)
        if not text.strip():
            raise DomainError(
                "This PDF looks scanned (no selectable text). Upload a photo of the page instead.", 422
            )
        return text
    if name.endswith((".png", ".jpg", ".jpeg", ".webp")):
        try:
            img = Image.open(io.BytesIO(data)).convert("L")
            return pytesseract.image_to_string(img)
        except pytesseract.TesseractNotFoundError:
            raise DomainError(
                "OCR is not available on this server. Install Tesseract or upload a PDF.", 400
            )
        except Exception:
            raise DomainError("Could not read that image. Try a sharper, well-lit photo.", 400)
    if name.endswith(".txt"):
        try:
            return data.decode("utf-8", errors="replace")
        except Exception:
            raise DomainError("Could not decode text file.", 400)
    raise DomainError("Unsupported file type. Upload a PDF, image (JPG/PNG/WebP) or .txt file.", 415)