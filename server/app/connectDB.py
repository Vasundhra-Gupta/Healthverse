from pymongo import MongoClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from dotenv import load_dotenv
import os

load_dotenv()

def connectToMongoDB():
    try:
        mongodb_uri = os.getenv("MONGO_DB_URL")
        client = MongoClient(mongodb_uri)
        print("Connected to MongoDB Succesfully.")
        return client
    except Exception as e:
        print("Error connecting to MongoDB:", e)
        return None

def connectToPostgreSQL():
    try:
        postgres_uri = os.getenv("POSTGRES_DB_URL")
        engine = create_engine(postgres_uri)
        session = sessionmaker(autoflush=False, autocommit=False, bind=engine)
        print("Connected to PostgreSQL Succesfully.")
        return session

    except Exception as e:
        print("Error connecting to PostgreSQL:", e)
        return None

async def init_db():
    db = os.environ.get("DB_TYPE", "mongodb")
    if(db == "mongodb"):
        return await connectToMongoDB()
    elif(db == "postgres"):
        return await connectToPostgreSQL()
    else:
        print("Invalid DB_TYPE specified. Please set DB_TYPE to either 'mongodb' or 'postgresql'.")
        return None

