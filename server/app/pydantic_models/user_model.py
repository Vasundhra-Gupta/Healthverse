from pydantic import BaseModel, EmailStr, Field

class User(BaseModel):
      _id: str
      username: str = Field(..., min_length=3, max_length=20, pattern="^[a-zA-Z0-9_]+$")
      email: EmailStr
      password: str = Field(..., min_length=8, max_length=12)

