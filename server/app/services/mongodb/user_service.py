from fastapi.responses import JSONResponse
from fastapi import HTTPException, Depends
from ...utils.dependency import get_db
from ...pydantic_models.user_model import User
from ...interfaces.user_interface import UserInterface
import uuid


class MongoUser (UserInterface):

      def register_user(self, user: User, db):
            try: 
                  user._id = str(uuid.uuid4())
                  print(user.model_dump())
                  res = db["users"].insert_one(user.model_dump())
                  print(res)
                  return JSONResponse(status_code=201, content={"message": "user registered successfully"})
            except HTTPException as err:
                  return JSONResponse(status_code=err.status_code, content={"message": err.detail})
                  

      def login_user(self, credentials):
            print("Logging in user from MongoDB with credentials:", credentials)

      def logout(self, userId):
            print("Logged out", userId)

      def get_user_profile(self, user_id):
            print("Getting user profile from MongoDB for user ID:", user_id)

      def update_user_profile(self, user_id, updated_data):
            print("Updating user profile in MongoDB for user ID:", user_id, "with data:", updated_data)
      
      def delete_user(self, user_id):
            print("Deleting user from MongoDB with user ID:", user_id)

