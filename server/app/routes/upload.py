from fastapi import APIRouter, UploadFile, File, HTTPException
from ..utils.cloudinary import upload_file_on_cloudinary, delete_file_from_cloudinary
from ..utils.text_extraction import extract_text
upload_router = APIRouter()

@upload_router.post("/file")
async def upload_file(file: UploadFile = File(...)):
      result = upload_file_on_cloudinary(file.file)
      return {
            "message": "File uploaded successfully",
            "data": result,
      }

@upload_router.delete("/file/{public_id}")
async def delete_file(public_id: str):
      result = delete_file_from_cloudinary(public_id)
      return {
            "message": "File deleted successfully",
            "data": result
      }


@upload_router.post("/extract")
async def extract_report(file: UploadFile = File(...)):

      file_path = f"temp/{file.filename}"

      with open(file_path, "wb") as buffer:
            buffer.write(await file.read())

      text = extract_text(file_path)

      return {
            "extracted_text": text
      }