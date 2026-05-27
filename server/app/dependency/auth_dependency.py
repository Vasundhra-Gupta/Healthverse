from fastapi import Depends, HTTPException
from starlette.requests import Request
from ..utils.dependency import get_db
from ..constants.errorCodes import UNAUTHORIZED
from ..auth.jwt_handler import verify_token

def get_current_user(request: Request, db=Depends(get_db) ):
      token = request.cookies.get("access_token")

      if not token:
            raise HTTPException(status_code=UNAUTHORIZED, detail="Token missing.")
      
      payload = verify_token(token)
      
      if payload is None:
            raise HTTPException(status_code=UNAUTHORIZED, detail="Invalid or expired token.")
      
      user_id = payload.get("id")

      if not user_id:
            raise HTTPException(status_code=UNAUTHORIZED, detail="Invalid token payload.")

      user = db["users"].find_one({"_id": user_id})

      if not user:
            raise HTTPException(status_code=UNAUTHORIZED, detail="User not found.") 

      user.pop("password", None)
      return user