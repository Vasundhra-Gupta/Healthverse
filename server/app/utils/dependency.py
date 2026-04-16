from fastapi import Request

def get_db(request: Request):
      db = request.app.state.db
      return db["Healthverse"]