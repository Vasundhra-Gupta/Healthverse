FROM python:3.11-slim

# Tesseract is needed to read lab reports uploaded as photos
RUN apt-get update \
    && apt-get install -y --no-install-recommends tesseract-ocr \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY requirements.txt .
RUN pip install --no-cache-dir --upgrade pip && pip install --no-cache-dir -r requirements.txt

COPY . .

EXPOSE 8000

# Use docker-compose "develop.watch" for live reload in development
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
