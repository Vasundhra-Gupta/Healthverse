from fastapi import APIRouter, Depends

from ..pydantic_models.user_model import User

from ..utils.serviceObject import getServiceObject
from ..utils.dependency import get_db

user_router = APIRouter()

userObject = getServiceObject("user")

@user_router.post("/register")
def register_user(user_data: User, db=Depends(get_db)):
    return userObject.register_user(user_data, db)

@user_router.post("/login")
def login_user(credentials: User):
    return userObject.login_user(credentials)

@user_router.patch("/logout")
def logout_user(userId):
    return userObject.logout(userId)
