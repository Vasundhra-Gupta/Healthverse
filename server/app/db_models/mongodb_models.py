from fastapi import Depends

from ..connectDB import init_db
from ..utils.dependency import get_db

client = Depends(get_db)

users = client["healthverse"]["users"]