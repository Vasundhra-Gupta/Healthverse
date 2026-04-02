from fastapi import APIRouter

from ..pydantic_models.user_model import User, UserLogin

from ..utils.serviceObject import getServiceObject

user_router = APIRouter()

userObject = getServiceObject("user")
@user_router.post("/register")
def register_user(user_data: User):
    userObject.register_user(user_data)
    return {"message": "User registered successfully"}

@user_router.post("/login")
def login_user(credentials: UserLogin):
    userObject.login_user(credentials)
    return {"message": "User logged in successfully"}

