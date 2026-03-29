from app.app import app
from app.connectDB import init_db

# @app.on_event("startup")
# def startup_event():
#       init_db()

@app.get("/health")
def health_check():    
    return {"status": "healthy"}