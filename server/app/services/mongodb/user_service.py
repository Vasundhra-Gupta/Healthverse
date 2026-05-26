from fastapi import HTTPException
from ...utils.dependency import get_db
from ...pydantic_models.user_model import User
from ...interfaces.user_interface import UserInterface

from ...auth.password_handler import (hash_password, verify_password)
from ...auth.jwt_handler import create_access_token
from ...constants.errorCodes import CREATED, BAD_REQUEST
import uuid


class MongoUser (UserInterface):
      def get_user(self, data, db):
            return db["users"].find_one({"$or": [{"email": data}, {"username": data}]})

      def register_user(self, user, db):
            print(user.model_dump())

            existing_user = self.get_user(user.userinput, db)

            if existing_user:
                  raise HTTPException(status_code=BAD_REQUEST, detail="User already exists.")
            
            hashed_password = hash_password(user.password)

            new_user = {
                  "_id": str(uuid.uuid4()),
                  "username": user.username,
                  "email": user.email,
                  "password": hashed_password
            }
            db["users"].insert_one(new_user)

            return {"message": "User registered successfully"}    

      def login_user(self, credentials, db):
            user = self.get_user(credentials.userinput, db)

            if not user:
                  raise HTTPException(status_code=BAD_REQUEST, detail="Invalid credentials.")
            
            if not verify_password(credentials.password, user["password"]):
                  raise HTTPException(status_code=BAD_REQUEST, detail="Invalid credentials.")
            
            token = create_access_token({"id": user["_id"]})
            return {"access_token": token, "token_type": "bearer"}


      def logout_user(self, token_payload, db):
            # Implementation for logout user
            pass
