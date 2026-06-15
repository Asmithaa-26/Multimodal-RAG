# Deployment Guide — Offline Multimodal RAG Platform

This document outlines deployment configurations, offline model loading strategies, and production staging configurations.

---

## 🔒 Security Configuration & Credentials

### 1. Generating AES Encryption Keys
The application uses Fernet symmetric cryptography to encrypt all uploaded intelligence documents at rest. You must generate a secure base64-encoded 32-byte key:
```python
# In python shell
import cryptography.fernet
print(cryptography.fernet.Fernet.generate_key().decode())
```
Add this key as the `ENCRYPTION_KEY` inside your `.env` file.

### 2. Changing Default Admin Passwords
Modify the default credentials prior to launching the system in an offline network:
* `ADMIN_DEFAULT_USER=admin`
* `ADMIN_DEFAULT_PASSWORD=admin_super_secret_sih`
On startup, the FastAPI initializer checks the database and automatically seeds the account if it is missing.

---

## 📦 Offline Model Weights Caching

To operate in a strictly air-gapped/offline network, download the models while connected to the internet and cache them into the persistent model directory (`./data/models`):

### 1. Embedding Model (BGE-large-en-v1.5)
```python
from sentence_transformers import SentenceTransformer
# Saves weight caches directly to the specified folder
SentenceTransformer("BAAI/bge-large-en-v1.5", cache_folder="./data/models")
```

### 2. Cross-Modal Model (CLIP ViT-B/32)
```python
SentenceTransformer("sentence-transformers/clip-ViT-B-32", cache_folder="./data/models")
```

### 3. Speech-to-Text Model (Whisper Base)
```python
import whisper
whisper.load_model("base", download_root="./data/models")
```

### 4. Reranking Model (MiniLM Cross-Encoder)
```python
from sentence_transformers import CrossEncoder
CrossEncoder("cross-encoder/ms-marco-MiniLM-L-6-v2", cache_folder="./data/models")
```

When containerizing, mounting `./data/models` (or `backend_models` docker volume) inside `/app/models` enables the backend service to access these model directories.

---

## 🚀 Running via Docker Compose

Configure your `.env` variables and start the system:
```bash
docker-compose up --build -d
```

### Port Mappings:
* **Next.js UI**: `http://localhost:3000`
* **FastAPI Backend (Swagger API Docs)**: `http://localhost:8000/docs`
* **PostgreSQL DB Engine**: Port `5432`
* **ChromaDB Vector Store**: Port `8080` (accessible via localhost/http)

---

## 🔧 Troubleshooting Offline Startup

### 1. PyTorch CUDA Fallback
If GPU hardware is not available in the offline deployment site, the python scripts automatically fall back to CPU execution. Whisper and sentence-transformers execute smoothly on modern multi-core CPUs. Ensure you allocate at least **8GB RAM** to the docker container runtime to prevent out-of-memory errors when parsing transcripts.

### 2. Resetting ChromaDB Indexing
If vector collections get corrupted, trigger the Chroma DB reset endpoint:
```bash
curl -X POST http://localhost:8080/api/v1/reset
```
*(Ensure `ALLOW_RESET=TRUE` is enabled in `docker-compose.yml` environment variables).*
