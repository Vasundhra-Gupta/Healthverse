from fastapi import APIRouter, Depends

from ..dependency.auth_dependency import get_current_user

from ..pydantic_models.user_model import User, UserLogin

from ..utils.serviceObject import getServiceObject
from ..utils.dependency import get_db

user_router = APIRouter()

userObject = getServiceObject("user")

@user_router.post("/register")
def register_user(user_data: User, db=Depends(get_db)):
    return userObject.register_user(user_data, db)

@user_router.post("/login")
def login_user(credentials: UserLogin, db=Depends(get_db)):
    return userObject.login_user(credentials, db)

@user_router.get("/google/login")
async def google_login():
    return {"message": "Google login endpoint"}

@user_router.patch("/logout")
def logout_user(token_payload: dict = Depends(get_current_user), db=Depends(get_db)):
    return userObject.logout_user(token_payload, db)
