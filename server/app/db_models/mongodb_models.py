from ..connectDB import init_db

client = init_db()

healthverse= client["healthverse"]

users = healthverse["users"]
