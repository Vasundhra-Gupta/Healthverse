from pymongo import MongoClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from dotenv import load_dotenv
import os

load_dotenv()

def connectToMongoDB():
    try:
        global client
        mongodb_uri = os.getenv("MONGO_DB_URL")

        if not mongodb_uri:
            raise ValueError("Mongo db url not found")
        
        client = MongoClient(mongodb_uri)

        client.admin.command("ping")
        print("Connected to MongoDB Succesfully.")
        return client
    except Exception as e:
        print("Error connecting to MongoDB:", e)
        return None

def connectToPostgreSQL():
    try:
        postgres_uri = os.getenv("POSTGRES_DB_URL")

        if not postgres_uri:
            raise ValueError("Postgres db url not found")
        
        engine = create_engine(postgres_uri)

        with engine.connect() as conn:
            conn.execute("SELECT 1")

        session = sessionmaker(autoflush=False, autocommit=False, bind=engine)
        print("Connected to PostgreSQL Succesfully.")
        return session # this is a session factory, not a single session unlike mongodb, so we have to close it after using it everytime!

    except Exception as e:
        print("Error connecting to PostgreSQL:", e)
        return None

async def init_db():
    db = os.environ.get("DB_TYPE", "mongodb")
    
    if(db == "mongodb"):
        return connectToMongoDB()
    elif(db == "postgres"):
        return connectToPostgreSQL()
    else:
        print("Invalid DB_TYPE specified. Please set DB_TYPE to either 'mongodb' or 'postgres'.")
        return None

