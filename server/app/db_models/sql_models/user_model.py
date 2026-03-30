from sqlalchemy import Integer, Float, String, Column
from sqlalchemy.ext.declarative import declarative_base

Base = declarative_base()

class User(Base):
      __tablename__ = "users"
      _id= Column(String, primary_key=True, index=True)
      username= Column(String)
      email= Column(String)
      password= Column(String)