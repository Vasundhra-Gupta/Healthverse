# HealthVerse API v2

Proactive AI health coach backend. FastAPI + SQLAlchemy + LLM-compatible client.

> Educational only. Does not diagnose or change medication.

## Quick start

```bash
cd backend
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
# edit .env — at minimum set LLM_API_KEY for Gemini, or point at Ollama
uvicorn app.main:app --reload

# 🚀 Docker Setup Guide 
(FastAPI + PostgreSQL / MongoDB)

## 📦 Prerequisites

* Docker installed
* Docker Compose installed


## 📁 Project Structure (example)

```
.
├── docker-compose.yml
├── server/
│   ├── Dockerfile
│   ├── .env
│   └── app/
```


## ⚙️ Environment Variables

Create a `.env` file inside `server/` and root directory using env.sample


## 🐳 Build & Run Commands

### 🔹 Run with PostgreSQL

```
docker compose --profile postgres up --build
```


### 🔹 Run with MongoDB

```
docker compose --profile mongodb up --build
```


### 🔹 Run in Detached Mode (background)

```
docker compose --profile postgres up --build -d
```

or

```
docker compose --profile mongodb up --build -d
```


## 🛑 Stop Containers

```
docker compose down
```


## 💣 Stop & Remove Volumes (Reset Database)

```
docker compose down -v
```


## 🔄 Rebuild Containers (after Dockerfile/env changes)

```
docker compose up --build
```


## 🧪 Check Running Containers

```
docker ps
```


## 🛠️ Access Containers

### Backend Container

```
docker exec -it backend-container bash
```


### PostgreSQL Container

```
docker exec -it postgre-container psql -U <vasu> -d <db>
```


### MongoDB Container

```
docker exec -it mongodb-container mongosh -u <vasu> -p 1234 --authenticationDatabase admin
```


## 📡 Application Access

* FastAPI Server: http://localhost:8000
* Docs: http://localhost:8000/docs


## ⚠️ Important Notes

* Containers communicate using **service names**:

  * PostgreSQL → `postgres`
  * MongoDB → `mongodb`
* Volumes persist data unless removed with `-v`.
* Environment variables are only used during first initialization.


