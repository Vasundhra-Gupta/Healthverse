import fitz
import easyocr

from pdf2image import convert_from_path


reader = easyocr.Reader(["en"])

def extract_text_from_image(self, image_path):

      result = reader.readtext(image_path)

      return "\n".join(
            [item[1] for item in result]
      )

def extract_text_from_pdf(self, pdf_path):

      doc = fitz.open(pdf_path)

      text = ""

      for page in doc:
            text += page.get_text()

      doc.close()

      if text.strip():
            return text

      return self.extract_scanned_pdf(pdf_path)

def extract_scanned_pdf(self, pdf_path):

      pages = convert_from_path(pdf_path)

      text = ""

      for page in pages:

            result = reader.readtext(page)

            page_text = "\n".join(
                  [item[1] for item in result]
            )

            text += page_text + "\n"

      return text

import os
def extract_text(file_path):
      extension = os.path.splitext(file_path)[1].lower()\
      
      if extension == ".pdf":
            return extract_text_from_pdf(file_path)
      if extension in [".jpg", ".jpeg", ".png", ".webp"]:
            return extract_text_from_image(file_path)
      
      raise ValueError("Unsupported file type. Only PDF and image files are supported.")
      