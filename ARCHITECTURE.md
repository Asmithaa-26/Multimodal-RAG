# System Architecture — Offline Multimodal RAG Platform

This document describes the unified semantic architecture, ingestion pipelines, cross-modal indexing, and database relationships of the platform.

---

## 🏗️ System Architecture Diagram

```mermaid
graph TD
    subgraph UI ["Frontend User Interface (Next.js + TS)"]
        A[Dashboard]
        B[Upload Center]
        C[Semantic Search]
        D[RAG Chat]
        E[Knowledge Graph]
    end

    subgraph API ["FastAPI Backend (Python)"]
        F[Auth Service]
        G[Document Ingestion Handler]
        H[Cross-Modal Search Engine]
        I[Grounded RAG Orchestrator]
        J[Admin Stats & Audit Log API]
    end

    subgraph Pipeline ["Offline Ingestion Cluster"]
        K1[PyMuPDF / docx Parser]
        K2[EasyOCR Engine]
        K3[Whisper Transcription]
        K4[spaCy NER Entity Extractor]
    end

    subgraph Vector ["Vector Database (ChromaDB)"]
        L1[text_chunks Collection: 1024-dim BGE-large]
        L2[image_chunks Collection: 512-dim CLIP]
    end

    subgraph SQL ["Relational Store (PostgreSQL / SQLite)"]
        M1[(Users & Audit Logs)]
        M2[(Documents & Chunks)]
        M3[(Entities & Relationships)]
        M4[(Conversations & Messages)]
    end

    UI -->|JSON API Requests| API
    G --> Pipeline
    Pipeline -->|Generate Embeddings| Vector
    Pipeline -->|Save Metadata & Relations| SQL
    I -->|Retrieve Chunks & Rerank| Vector
    I -->|Query History & Context| SQL
    I -->|Local Inference| O[Ollama / Local LLM Node]
```

---

## 🔄 Ingestion & RAG Data Flow

### 1. Multi-Modal Ingestion Flow
```text
[Upload File] ──> [SHA-256 Hash check] ──> [AES Encryption & Save] ──> [Background Ingestion Task]
                                                                                │
      ┌─────────────────────────┬─────────────────────────┬─────────────────────┘
      ▼                         ▼                         ▼
 [PDF/DOCX]                  [Image]                   [Audio]
  * PyMuPDF Text extract      * EasyOCR Text extract    * Whisper transcription
  * Paragraph chunking        * BGE text embed          * Segment timestamps
  * BGE text embed            * CLIP image embed        * BGE text embed
      │                         │                         │
      ▼                         ▼                         ▼
 [Insert: DB Chunks]  ──> [Insert: Chroma Collections] ──> [spaCy NER KG Extraction]
```

### 2. Conversational RAG Pipeline
```mermaid
sequenceDiagram
    participant U as Analyst
    participant API as FastAPI Orchestrator
    participant V as ChromaDB
    participant R as CrossEncoder Reranker
    participant LLM as Local Llama 3.1
    participant DB as SQL Database

    U->>API: Submit secure query (Text/Audio/Image)
    activate API
    API->>V: Retrieve semantic candidate chunks (Top 20)
    V-->>API: Return vectors & metadata
    API->>DB: SQL keyword match filtering
    DB-->>API: Return match chunks
    API->>R: Input query + candidates to Reranker
    R-->>API: Return scored candidates (Top 5)
    API->>API: Synthesize Grounded Prompt with citations
    API->>LLM: Send structured prompt
    LLM-->>API: Return grounded response text
    API->>DB: Save User & Assistant Messages
    API->>DB: Save Citations & Audit logs
    API-->>U: Return grounded answer + clickable sources
    deactivate API
```

---

## 🗄️ Relational Database Schema Overview

```text
  ┌──────────┐          ┌──────────────┐          ┌───────────────┐
  │  users   │ 1 ─── *  │  audit_logs  │          │   entities    │
  └────┬─────┘          └──────────────┘          └───────┬───────┘
       │                                                  │ 1
       │ 1                                                │
       ▼ *                                                ▼ *
  ┌───────────────┐                             ┌───────────────────┐
  │ conversations │                             │  entity_mentions  │
  └────┬──────────┘                             └─────────┬─────────┘
       │ 1                                                │ *
       ▼ *                                                │
  ┌───────────────┐                                       ▼ 1
  │   messages    │ 1 ─── * ┌───────────────────┐   ┌───────────────┐
  └────┬──────────┘         │ message_citations │ * │document_chunks│
       │                    └─────────┬─────────┘   └───────┬───────┘
       │                              │                     │ *
       └──────────────────────────────┘                     │
                                                            ▼ 1
                                                    ┌───────────────┐
                                                    │   documents   │
                                                    └───────────────┘
```
