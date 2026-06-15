# Multimodal Offline RAG Platform (SIH 2026 - Problem Statement 25231)

### Organization: NTRO | Theme: Smart Automation

A production-ready, fully containerized, offline-first Multimodal Retrieval-Augmented Generation (RAG) platform designed to ingest, encrypt, index, and query text documents, images, and audio recordings within a unified semantic retrieval framework.

---

## 🚀 Key Features

* **Offline Model Execution**: Integrated local pipelines for `BGE-large-en-v1.5` (embeddings), `CLIP ViT-B/32` (cross-modal image alignment), `OpenAI Whisper` (speech-to-text), `EasyOCR` (image reading), and local `Llama 3.1 8B` (reasoning).
* **Multi-Modal Ingestion Pipeline**: Auto-parsing of PDF (PyMuPDF) and DOCX (python-docx) files, Image OCR extraction, and MP3/WAV audio transcription with word-level timestamps.
* **Unified Cross-Modal Retrieval**: Text-to-Doc, Text-to-Image, Image-to-Doc, and Audio-to-Doc query processing.
* **Granular Citations & Clicking Overlay**: Exact page numbers, audio timestamps, and confidence scores mapped back to source text blocks with modal popup previews.
* **Semantic Knowledge Graph**: Automatic spaCy-based Named Entity Recognition (NER) and connection mapping across distinct document archives, visualized via an interactive SVG layout.
* **Defense-Grade Security**: AES-256 local file encryption, JSON Web Tokens (JWT) authentication, and Role-Based Access Control (RBAC).

---

## 📂 Project Directory Layout

```text
RAG/
├── backend/
│   ├── app/
│   │   ├── api/          # Routers (auth, documents, search, chat, admin)
│   │   ├── core/         # Config, security, DB connections
│   │   ├── models/       # SQLAlchemy models (User, Audit, Docs)
│   │   ├── schemas/      # Pydantic schemas (validations)
│   │   ├── services/     # Ingestion, OCR, Whisper, RAG, Embeddings, KG
│   │   └── tests/        # PyTest validation suites
│   ├── Dockerfile
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── app/          # Next.js pages (dashboard, upload, search, chat, admin)
│   │   └── components/   # Sidebar, visual graph node components
│   ├── Dockerfile
│   ├── package.json
│   ├── tailwind.config.js
│   └── tsconfig.json
├── docker-compose.yml
├── .env.example
└── README.md
```

---

## 🛠️ Offline Quick Start

### Prerequisites
* Docker Desktop installed (Windows/Linux/macOS)
* Ollama installed locally (for running Llama 3.1 8B)

### Running the System
1. **Initialize Local Ollama Reasoning Node**:
   ```bash
   ollama run llama3.1:8b
   ```
2. **Launch Container Orchestration**:
   ```bash
   docker-compose up --build -d
   ```
3. **Establish Secure Operator Session**:
   * Open the UI at `http://localhost:3000`
   * Authenticate using default seed credentials:
     * **Username**: `admin`
     * **Password**: `admin_super_secret_sih`
4. **Run Ingestion Tests**:
   * Execute python tests inside the backend container:
     ```bash
     docker-compose exec backend pytest app/tests
     ```

---

## 📦 Reference Guides
* Detailed configurations and deployment strategies: [DEPLOYMENT.md](file:///c:/Users/asmis/OneDrive/Desktop/projects/RAG/DEPLOYMENT.md)
* Architecture and Data Flow schemas: [ARCHITECTURE.md](file:///c:/Users/asmis/OneDrive/Desktop/projects/RAG/ARCHITECTURE.md)
* Smart India Hackathon judging advantages: [SIH_JUDGING.md](file:///c:/Users/asmis/OneDrive/Desktop/projects/RAG/SIH_JUDGING.md)
