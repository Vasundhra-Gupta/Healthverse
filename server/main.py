from fastapi import FastAPI
from contextlib import asynccontextmanager
from app.connectDB import init_db
from app.routes.index import user_router, reports_router, appointments_router, upload_router
from fastapi.middleware.cors import CORSMiddleware
from starlette.middleware.sessions import SessionMiddleware
import os

@asynccontextmanager
async def lifespan(app: FastAPI):
    client = await init_db()
    app.state.db = client # for access across diffrent routes
    yield
    if client:
        print("Closing MongoDB connection")
        client.close()
    
app = FastAPI(lifespan=lifespan)

app.add_middleware(SessionMiddleware, secret_key=os.getenv("SECRET_KEY")) 
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_credentials=True, allow_methods=["*"], allow_headers=["*"])

# app.add_middleware(auth_middleware)
app.include_router(user_router, prefix="/users", tags=["users"])
app.include_router(upload_router, prefix="/uploads", tags=["uploads"])
app.include_router(reports_router, prefix="/reports", tags=["reports"])
app.include_router(appointments_router, prefix="/appointments", tags=["appointments"])

@app.get("/")
def read_root():  
    print("Request received")
    return {"message": "Hello, World!"}



@app.get("/health")
def health_check():    
    return {"status": "healthy"}