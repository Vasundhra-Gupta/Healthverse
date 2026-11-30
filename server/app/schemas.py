"""Pydantic request models. Keep these minimal and close to the API."""
from pydantic import BaseModel, EmailStr, Field


class RegisterIn(BaseModel):
    email: EmailStr
    password: str = Field(min_length=6)
    name: str | None = None


class LoginIn(BaseModel):
    email: EmailStr
    password: str


class ProfileUpdate(BaseModel):
    name: str | None = None
    goals: str | None = None
    preferences: str | None = None
    allergies: str | None = None
    conditions: str | None = None
    age: int | None = Field(default=None, ge=5, le=120)
    sex: str | None = None
    height_cm: float | None = Field(default=None, ge=80, le=250)
    weight_kg: float | None = Field(default=None, ge=20, le=300)
    activity_level: str | None = None
    goal_type: str | None = None


class ChatIn(BaseModel):
    message: str = Field(min_length=1, max_length=2000)


class TextMealIn(BaseModel):
    description: str = Field(min_length=1, max_length=2000)
    meal_type: str | None = None


class CheckinAnswerIn(BaseModel):
    answer: str | int | float


class RegisterOut(BaseModel):
    token: str