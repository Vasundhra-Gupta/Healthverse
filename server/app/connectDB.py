from pymongo import MongoClient
from sqlalchemy import create_engine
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
        client = create_engine(postgres_uri)
        print(client.connect())
        print("Connected to PostgreSQL Succesfully.")
        return client

    except Exception as e:
        print("Error connecting to PostgreSQL:", e)
        return None

def init_db():
    db = os.environ.get("DB_TYPE", "mongodb")
    global client
    if(db == "mongodb"):
        return connectToMongoDB()
    elif(db == "postgres"):
        return connectToPostgreSQL()
    else:
        print("Invalid DB_TYPE specified. Please set DB_TYPE to either 'mongodb' or 'postgresql'.")
        return None

