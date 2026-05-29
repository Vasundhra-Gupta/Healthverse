import cloudinary
from cloudinary import CloudinaryImage, uploader, api
import json
import os

from fastapi import HTTPException

cloudinary.config(
      cloud_name = os.getenv("CLOUDINARY_CLOUD_NAME"),
      api_key = os.getenv("CLOUDINARY_API_KEY"),
      api_secret = os.getenv("CLOUDINARY_API_SECRET"),
)

def upload_file_on_cloudinary(file_path):
      try:
            response = uploader.upload(file=file_path)
            print(f"File uploaded successfully: {response.get('secure_url')}")
            return {
                  "url": response.get("secure_url"), 
                  "public_id": response.get("public_id")
            }
      except Exception as e:
            raise HTTPException(
            status_code=500,
            detail=f"Cloudinary upload failed: {str(e)}"
      )
      
def delete_file_from_cloudinary(public_id):
      try:
            print(public_id)
            response = uploader.destroy(public_id)
            return response
      except Exception as e:
            raise HTTPException(
            status_code=500,
            detail=f"Cloudinary delete failed: {str(e)}"
      )