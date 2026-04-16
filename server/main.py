from fastapi import FastAPI
from contextlib import asynccontextmanager
from app.connectDB import init_db
from app.routes.index import user_router, reports_router, appointments_router

@asynccontextmanager
async def lifespan(app: FastAPI):
    client = await init_db()
    app.state.db = client # for access across diffrent routes
    yield
    if client:
        print("Closing MongoDB connection")
        client.close()
    
app = FastAPI(lifespan=lifespan)

app.include_router(user_router, prefix="/users", tags=["users"])
app.include_router(reports_router, prefix="/reports", tags=["reports"])
app.include_router(appointments_router, prefix="/appointments", tags=["appointments"])

@app.get("/")
def read_root():  
    print("Request received")
    return {"message": "Hello, World!"}



@app.get("/health")
def health_check():    
    return {"status": "healthy"}