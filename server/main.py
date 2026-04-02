from app.app import app


@app.get("/health")
def health_check():    
    return {"status": "healthy"}