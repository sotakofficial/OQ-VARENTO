FROM python:3.12-slim
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
WORKDIR /app
RUN pip install --no-cache-dir fastapi==0.115.6 pydantic==2.10.4 uvicorn[standard]==0.34.0 redis==5.2.1
COPY services/ai-engine/app/orchestrator/workforce_engine.py /app/workforce_engine.py
EXPOSE 8000
CMD ["uvicorn","workforce_engine:app","--host","0.0.0.0","--port","8000"]
