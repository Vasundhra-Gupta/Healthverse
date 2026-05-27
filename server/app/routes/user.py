from fastapi import APIRouter, Depends
from fastapi.requests import Request

from ..auth.oauth import oauth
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

@user_router.get("/auth/google")
async def google_login(request: Request):
    redirect_uri = request.url_for("google_callback")
    return await oauth.google.authorize_redirect(
        request,
        redirect_uri
    )

@user_router.get("/auth/google/callback", name="google_callback")
async def google_callback(request: Request,db=Depends(get_db)):
    token = await oauth.google.authorize_access_token(request)
    user_info = token.get("userinfo")
    return userObject.login_by_google(user_info,db)

@user_router.patch("/logout")
def logout_user(current_user: User = Depends(get_current_user)):
    return userObject.logout_user()
