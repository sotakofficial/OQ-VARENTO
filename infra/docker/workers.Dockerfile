FROM python:3.12-slim
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 MEDIA_ROOT=/var/lib/oq-varento/media
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends ffmpeg ca-certificates && rm -rf /var/lib/apt/lists/*
RUN pip install --no-cache-dir redis==5.2.1 aiohttp==3.11.11
COPY services/workers/worker.py /app/worker.py
RUN mkdir -p /var/lib/oq-varento/media
CMD ["python","/app/worker.py"]
