from fastapi import APIRouter, UploadFile, File, HTTPException
from ..utils.cloudinary import upload_file_on_cloudinary, delete_file_from_cloudinary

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