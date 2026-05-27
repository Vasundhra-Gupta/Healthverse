from typing import Optional
from datetime import datetime
from pydantic import BaseModel, ConfigDict, EmailStr, Field
from .enums.provider_enum import AuthProvider
from .enums.role_enum import UserRole
class User(BaseModel):

      # use enums true
      model_config = ConfigDict(
            use_enum_values=True
      )
      _id: Optional[str] = None
      username: str = Field(..., min_length=3, max_length=20, pattern="^[a-zA-Z0-9_]+$")
      email: EmailStr 
      password: str = Field(..., min_length=8, max_length=12)
      provider: AuthProvider = AuthProvider.LOCAL
      provider_id: Optional[str] = None
      role: UserRole= UserRole.USER
      created_at: datetime = Field(
            default_factory=datetime.now
      )
      updated_at: datetime = Field(
            default_factory=datetime.now
      )

class UserLogin(BaseModel):
      userinput: str= Field(..., examples=["john_doe", "john.doe@example.com"])
      password: str = Field(..., min_length=8, max_length=12)
