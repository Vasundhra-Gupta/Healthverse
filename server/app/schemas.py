"""Pydantic request models. Keep these minimal and close to the API."""
from pydantic import BaseModel, EmailStr, Field, field_validator

SEXES = {"male", "female", "other"}
ACTIVITY = {"sedentary", "light", "moderate", "active"}
GOALS = {"lose_weight", "gain_muscle", "maintain", "eat_healthier", "manage_condition"}
MEAL_TYPES = {"breakfast", "lunch", "dinner", "snack"}


def _blank_to_none(v):
    if isinstance(v, str) and not v.strip():
        return None
    return v


class RegisterIn(BaseModel):
    email: EmailStr
    password: str = Field(min_length=6, max_length=128)
    name: str | None = Field(default=None, max_length=80)


class LoginIn(BaseModel):
    email: EmailStr
    password: str = Field(max_length=128)


class ProfileUpdate(BaseModel):
    name: str | None = Field(default=None, max_length=80)
    goals: str | None = Field(default=None, max_length=500)
    preferences: str | None = Field(default=None, max_length=500)
    allergies: str | None = Field(default=None, max_length=500)
    conditions: str | None = Field(default=None, max_length=500)
    age: int | None = Field(default=None, ge=5, le=120)
    sex: str | None = None
    height_cm: float | None = Field(default=None, ge=80, le=250)
    weight_kg: float | None = Field(default=None, ge=20, le=300)
    activity_level: str | None = None
    goal_type: str | None = None

    @field_validator("*", mode="before")
    @classmethod
    def _blanks(cls, v):
        return _blank_to_none(v)

    @field_validator("sex")
    @classmethod
    def _sex(cls, v):
        if v is not None and v not in SEXES:
            raise ValueError(f"must be one of {sorted(SEXES)}")
        return v

    @field_validator("activity_level")
    @classmethod
    def _activity(cls, v):
        if v is not None and v not in ACTIVITY:
            raise ValueError(f"must be one of {sorted(ACTIVITY)}")
        return v

    @field_validator("goal_type")
    @classmethod
    def _goal(cls, v):
        if v is not None and v not in GOALS:
            raise ValueError(f"must be one of {sorted(GOALS)}")
        return v


class ChatIn(BaseModel):
    message: str = Field(min_length=1, max_length=2000)


class TextMealIn(BaseModel):
    description: str = Field(min_length=1, max_length=2000)
    meal_type: str | None = None


class FoodPick(BaseModel):
    food_id: str = Field(min_length=1, max_length=80)
    quantity: float = Field(default=1, gt=0, le=20)


class FoodMealIn(BaseModel):
    items: list[FoodPick] = Field(min_length=1, max_length=20)
    meal_type: str | None = None
    note: str | None = Field(default=None, max_length=300)


class CheckinAnswerIn(BaseModel):
    answer: str | int | float


class RegisterOut(BaseModel):
    token: str


class ReminderSlotIn(BaseModel):
    kind: str
    time: str
    enabled: bool = True


class ReminderSettingsIn(BaseModel):
    enabled: bool
    slots: list[ReminderSlotIn] = Field(default_factory=list, max_length=8)
    tz_offset_minutes: int | None = Field(default=None, ge=-840, le=840)


class PushKeys(BaseModel):
    p256dh: str = Field(max_length=255)
    auth: str = Field(max_length=255)


class PushSubscribeIn(BaseModel):
    endpoint: str = Field(max_length=1000, pattern=r"^https://")
    keys: PushKeys


class PushUnsubscribeIn(BaseModel):
    endpoint: str = Field(max_length=1000)
