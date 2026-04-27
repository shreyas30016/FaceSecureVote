FROM python:3.11-slim

WORKDIR /app

# Install necessary C-bindings for cryptography and utilities
RUN apt-get update && apt-get install -y --no-install-recommends \
    build-essential \
    && rm -rf /var/lib/apt/lists/*

COPY requirements.txt .

RUN pip install --no-cache-dir -r requirements.txt

# Copy backend and frontend files
COPY . .

EXPOSE 5000

ENV FLASK_ENV=production
ENV PYTHONPATH="/app"

# Launch Flask securely with Gunicorn
CMD ["gunicorn", "-w", "4", "-b", "0.0.0.0:5000", "backend.app:create_app()"]
