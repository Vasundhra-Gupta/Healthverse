from fastapi import HTTPException
from ...utils.dependency import get_db
from ...pydantic_models.user_model import User
from fastapi.responses import JSONResponse
from ...interfaces.user_interface import UserInterface

from ...auth.password_handler import (hash_password, verify_password)
from ...auth.jwt_handler import create_access_token
from ...constants.errorCodes import BAD_REQUEST, OK
import uuid


class MongoUser (UserInterface):
      def get_user(self, data, db):
            return db["users"].find_one({"$or": [{"email": data}, {"username": data}]})

      def register_by_google(self, user, db):
            existing_user_by_email = self.get_user(user["email"], db)
            if existing_user_by_email:
                  return existing_user_by_email
            
            existing_user_by_username = self.get_user(user["name"], db)
            if existing_user_by_username:
                  return existing_user_by_username

            new_user = {
                  "_id": str(uuid.uuid4()),
                  "username": user["name"],
                  "email": user["email"],
                  "password": None,
                  "provider": "google",
                  "provider_id": user["sub"]
            }
            
            db["users"].insert_one(new_user)

            return new_user
      
      def register_user(self, user, db):

            existing_user_by_email = self.get_user(user.email, db)
            existing_user_by_username = self.get_user(user.username, db)

            if existing_user_by_email or existing_user_by_username:
                  raise HTTPException(status_code=BAD_REQUEST, detail="User already exists.")
            
            hashed_password = hash_password(user.password)

            new_user = {
                  "_id": str(uuid.uuid4()),
                  "username": user.username,
                  "email": user.email,
                  "password": hashed_password,
            }
            db["users"].insert_one(new_user)

            return {"message": "User registered successfully"}    

      def login_by_google(self, credentials, db):
            user = self.get_user(credentials["email"], db)

            if not user:
                  user = self.register_by_google(credentials, db)

            
            token = create_access_token({"id": str(user["_id"])})

            response = JSONResponse(status_code=OK, content={"message": "Google Login successful"})
            response.set_cookie(key="access_token", value=token, httponly=True, secure=False)

            return response
      
      def login_user(self, credentials, db):
            user = self.get_user(credentials.userinput, db)

            if not user:
                  raise HTTPException(status_code=BAD_REQUEST, detail="Invalid credentials.")
            
            if not verify_password(credentials.password, user["password"]):
                  raise HTTPException(status_code=BAD_REQUEST, detail="Invalid credentials.")
            
            token = create_access_token({"id": str(user["_id"])})

            response = JSONResponse(status_code=OK, content={"message": "Login successful"})
            response.set_cookie(key="access_token", value=token, httponly=True, secure=False)

            return response


      def logout_user(self):
            response = JSONResponse(status_code=OK, content={"message": "Logout successful"})
            response.delete_cookie(key="access_token")
            return response

            
