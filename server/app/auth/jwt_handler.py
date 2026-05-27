from jose import JWTError, jwt
from datetime  import datetime, timedelta
import os
SECRET_KEY = os.getenv("SECRET_KEY")
ALGORITHM = os.getenv("ALGORITHM")
ACCESS_TOKEN_EXPIRY = os.getenv("ACCESS_TOKEN_EXPIRY") or 15

def create_access_token(data: dict):
      expire = datetime.now() + timedelta(minutes=int(ACCESS_TOKEN_EXPIRY))
      data.update({"exp": expire})
      return jwt.encode(data, SECRET_KEY, algorithm=ALGORITHM)

def verify_token(token:str):
      try:
            payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
            return payload
      except JWTError:
            return None