from fastapi import FastAPI
from contextlib import asynccontextmanager
from .connectDB import init_db
from .routes.index import user_router, reports_router, appointments_router

@asynccontextmanager
async def lifespan(app: FastAPI):
    client = await init_db()
    yield
    if(client):
        client.close()

# need to export client to be used in other modules

app = FastAPI(lifespan=lifespan)

app.include_router(user_router, prefix="/users", tags=["users"])
app.include_router(reports_router, prefix="/reports", tags=["reports"])
app.include_router(appointments_router, prefix="/appointments", tags=["appointments"])

@app.get("/")
def read_root():  
    print("Request received")
    return {"message": "Hello, World!"}

@app.get("/age/{age}")
def read_root(age: int):  
    return {"message": f"Hello, World! You are {age} years old."}

