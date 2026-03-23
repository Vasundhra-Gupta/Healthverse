from pymongo import MongoClient
from dotenv import load_dotenv
import os

load_dotenv()

def connectToMongoDB():
    try:
        mongodb_uri = os.getenv("MONGO_DB_URL")
        client = MongoClient(mongodb_uri)
        return client
    except Exception as e:
        print("Error connecting to MongoDB:", e)
        return None

def connectToPostgreSQL():
    try:
        postgres_uri = os.getenv("POSTGRES_DB_URL")

    except Exception as e:
        print("Error connecting to PostgreSQL:", e)
        return None


client = connectToMongoDB()
try:
    database = client.get_database("sample_mflix")
    movies = database.get_collection("movies")

    # Query for a movie that has the title 'Back to the Future'
    query = { "title": "Back to the Future" }
    movie = movies.find_one(query)

    print(movie["plot"])

    client.close()

except Exception as e:
    print("Error connecting to MongoDB:", e)
