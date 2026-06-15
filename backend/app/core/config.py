import os
from pathlib import Path
from typing import Optional
from pydantic_settings import BaseSettings

class Settings(BaseSettings):
    PROJECT_NAME: str = "SIH 2026 Multimodal RAG Platform"
    API_V1_STR: str = "/api/v1"
    
    # Database Configuration
    DATABASE_URL: str = "sqlite:///./sih_rag.db" # Default fallback to SQLite
    
    # Vector Database Configuration
    CHROMA_HOST: str = "localhost"
    CHROMA_PORT: int = 8080
    
    # Security Configuration
    JWT_SECRET: str = "sih_jwt_secret_token_key_2026_super_secure"
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 1440
    
    # Directory Configuration
    UPLOAD_DIR: str = "./data/uploads"
    MODEL_DIR: str = "./data/models"
    
    # Offline Model Configurations
    EMBEDDING_MODEL_NAME: str = "BAAI/bge-large-en-v1.5"
    CLIP_MODEL_NAME: str = "sentence-transformers/clip-ViT-B-32"
    WHISPER_MODEL_NAME: str = "base"
    LLM_MODEL_NAME: str = "llama3.1:8b"
    OLLAMA_BASE_URL: str = "http://localhost:11434"
    
    # Encryption and Admin Setup
    ENCRYPTION_KEY: str = "g-LzE9K84i-U18jCg_f_xpxdG6e8w5vX1F39t4f7Y6E="
    ADMIN_DEFAULT_USER: str = "admin"
    ADMIN_DEFAULT_PASSWORD: str = "admin_super_secret_sih"

    class Config:
        case_sensitive = True
        env_file = ".env"

settings = Settings()

# Ensure directories exist
Path(settings.UPLOAD_DIR).mkdir(parents=True, exist_ok=True)
Path(settings.MODEL_DIR).mkdir(parents=True, exist_ok=True)
