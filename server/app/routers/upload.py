from fastapi import APIRouter, UploadFile, File, HTTPException
from ..utils.cloudinary import upload_file_on_cloudinary, delete_file_from_cloudinary
import requests
upload_router = APIRouter()

@upload_router.post("/file")
async def upload_file(file: UploadFile = File(...)):
      result = upload_file_on_cloudinary(file.file)

      response = requests.get(result["url"])

      # text = extract_text(response.content)

      return {
            "message": "File uploaded successfully",
            "data": response.json() if response.headers.get("Content-Type") == "application/json" else result,
            # "extracted_text": text
      }

@upload_router.delete("/file/{public_id}")
async def delete_file(public_id: str):
      result = delete_file_from_cloudinary(public_id)
      return {
            "message": "File deleted successfully",
            "data": result
      }
