import hashlib
import os
from fastapi import APIRouter, Depends, UploadFile, File, BackgroundTasks, HTTPException, status
from sqlalchemy.orm import Session
from typing import List

from app.core.config import settings
from app.core.database import get_db
from app.core.security import get_current_user, RoleChecker, encrypt_data
from app.models.models import Document, DocumentChunk, AuditLog
from app.schemas.schemas import DocumentOut, DocumentDetail
from app.services.document_parser import DocumentParser
from app.services.ocr import ocr_service
from app.services.whisper_service import whisper_service
from app.services.vector_store import vector_store_service
from app.services.knowledge_graph import kg_service

router = APIRouter(prefix="/documents", tags=["Documents"])
parser = DocumentParser()

def calculate_hash(file_bytes: bytes) -> str:
    """Calculates SHA-256 hash of a file for duplicate checking."""
    return hashlib.sha256(file_bytes).hexdigest()

def process_file_background(document_id: int, file_path: str, file_type: str, db_session_factory):
    """
    Background worker that ingests documents, transcribes audio, processes OCR,
    generates dense/cross-modal embeddings, and populates ChromaDB and the Knowledge Graph.
    """
    # Create a new DB session for background task
    db: Session = db_session_factory()
    doc = db.query(Document).filter(Document.id == document_id).first()
    if not doc:
        db.close()
        return

    try:
        chunks_to_insert = []
        
        # 1. Parse based on file type
        if file_type == "pdf" or file_type == "docx":
            # DocumentParser parses and chunks
            parsed_chunks = parser.process_document(file_path, file_type)
            for pc in parsed_chunks:
                chunks_to_insert.append({
                    "chunk_index": pc["chunk_index"],
                    "content": pc["content"],
                    "page_num": pc["page_num"],
                    "confidence_score": 1.0
                })
                
        elif file_type == "image":
            # Extract text via OCR
            ocr_res = ocr_service.extract_text(file_path)
            ocr_text = ocr_res["content"]
            
            # Save OCR text chunk
            chunks_to_insert.append({
                "chunk_index": 0,
                "content": ocr_text if ocr_text.strip() else "[Empty Image/No text detected]",
                "confidence_score": ocr_res["confidence"],
                "image_id": f"img_{document_id}"
            })
            
            # Generate and index CLIP Image embedding in Vector DB
            vector_store_service.add_image_chunk(
                chunk_id=f"img_chunk_{document_id}",
                document_id=document_id,
                image_path=file_path,
                image_id=f"img_{document_id}"
            )
            
        elif file_type == "audio":
            # Transcribe via Whisper
            whisper_res = whisper_service.transcribe_audio(file_path)
            segments = whisper_res["segments"]
            
            # Save segments as separate chunks for timestamped citation matching
            for seg in segments:
                chunks_to_insert.append({
                    "chunk_index": seg["chunk_index"],
                    "content": seg["text"],
                    "timestamp_start": seg["start"],
                    "timestamp_end": seg["end"],
                    "confidence_score": seg["confidence"]
                })
                
        # 2. Write Chunks to SQLite/PostgreSQL Database
        created_chunks = []
        for c in chunks_to_insert:
            db_chunk = DocumentChunk(
                document_id=document_id,
                chunk_index=c["chunk_index"],
                content=c["content"],
                page_num=c.get("page_num"),
                timestamp_start=c.get("timestamp_start"),
                timestamp_end=c.get("timestamp_end"),
                image_id=c.get("image_id"),
                confidence_score=c["confidence_score"]
            )
            db.add(db_chunk)
            db.flush()
            created_chunks.append(db_chunk)
            
        # 3. Write Embeddings to Vector DB (ChromaDB)
        chroma_payload = []
        for dc in created_chunks:
            chroma_payload.append({
                "id": dc.id,
                "document_id": document_id,
                "content": dc.content,
                "file_type": file_type,
                "page_num": dc.page_num,
                "timestamp_start": dc.timestamp_start,
                "timestamp_end": dc.timestamp_end,
                "image_id": dc.image_id,
                "confidence_score": dc.confidence_score
            })
            
        if chroma_payload:
            vector_store_service.add_text_chunks(chroma_payload)
            
        # 4. Extract Entities & Relationships for Knowledge Graph
        # Run on each chunk's content
        for dc in created_chunks:
            if dc.content and len(dc.content.strip()) > 10:
                kg_service.extract_entities_and_relations(dc.content, db, dc.id)
                
        # Ingestion Complete
        doc.status = "completed"
        db.add(doc)
        db.commit()
        
    except Exception as e:
        doc.status = "failed"
        db.add(doc)
        db.commit()
        # Create failure audit log
        audit = AuditLog(
            action="document_ingestion_failure",
            target=f"Doc ID: {document_id}, Error: {str(e)}"
        )
        db.add(audit)
        db.commit()
    finally:
        db.close()

@router.post("/upload", response_model=DocumentOut, status_code=status.HTTP_202_ACCEPTED)
def upload_document(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user = Depends(RoleChecker(["admin", "analyst"]))
):
    """
    Encrypts and saves uploaded file. Checks for duplicates. 
    Triggers asynchronous processing task.
    """
    file_bytes = file.file.read()
    file_hash = calculate_hash(file_bytes)
    
    # 1. Duplicate Detection
    existing_doc = db.query(Document).filter(Document.file_hash == file_hash).first()
    if existing_doc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Duplicate detected! This file is identical to '{existing_doc.name}' (ID: {existing_doc.id})"
        )
        
    # 2. Determine File Type
    filename = file.filename.lower()
    if filename.endswith(".pdf"):
        file_type = "pdf"
    elif filename.endswith(".docx") or filename.endswith(".doc"):
        file_type = "docx"
    elif filename.endswith((".png", ".jpg", ".jpeg")):
        file_type = "image"
    elif filename.endswith((".mp3", ".wav", ".m4a", ".ogg")):
        file_type = "audio"
    else:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Unsupported file format. Please upload PDF, DOCX, Image, or Audio."
        )
        
    # 3. Encrypt File Content
    encrypted_bytes = encrypt_data(file_bytes)
    
    # Save Encrypted File to disk
    save_path = os.path.join(settings.UPLOAD_DIR, f"{file_hash}_{file.filename}")
    with open(save_path, "wb") as f:
        f.write(encrypted_bytes)
        
    # 4. Save Document Metadata
    new_doc = Document(
        name=file.filename,
        file_path=save_path,
        file_type=file_type,
        file_hash=file_hash,
        is_encrypted=True,
        status="processing"
    )
    db.add(new_doc)
    db.commit()
    db.refresh(new_doc)
    
    # Register Audit Log
    audit = AuditLog(
        user_id=current_user.id,
        action="document_upload",
        target=f"File: {new_doc.name}, Type: {new_doc.file_type}"
    )
    db.add(audit)
    db.commit()
    
    # 5. Dispatch background task using SessionMaker factory to avoid thread collisions
    from app.core.database import SessionLocal
    background_tasks.add_task(
        process_file_background,
        new_doc.id,
        save_path,
        file_type,
        SessionLocal
    )
    
    return new_doc

@router.get("/", response_model=List[DocumentOut])
def list_documents(db: Session = Depends(get_db), current_user = Depends(get_current_user)):
    """Lists all uploaded documents."""
    return db.query(Document).order_by(Document.created_at.desc()).all()

@router.get("/{document_id}", response_model=DocumentDetail)
def get_document_details(document_id: int, db: Session = Depends(get_db), current_user = Depends(get_current_user)):
    """Fetches details of a specific document including its sub-chunks."""
    doc = db.query(Document).filter(Document.id == document_id).first()
    if not doc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Document not found")
    return doc

@router.delete("/{document_id}", status_code=status.HTTP_200_OK)
def delete_document(
    document_id: int,
    db: Session = Depends(get_db),
    current_user = Depends(RoleChecker(["admin"]))
):
    """Deletes a document, its file, chunks, entities, and vector database embeddings."""
    doc = db.query(Document).filter(Document.id == document_id).first()
    if not doc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Document not found")
        
    # Delete file from local disk
    if os.path.exists(doc.file_path):
        try:
            os.remove(doc.file_path)
        except Exception:
            pass
            
    # Delete from Vector store (ChromaDB)
    vector_store_service.delete_document_vectors(document_id)
    
    # Audit log
    audit = AuditLog(
        user_id=current_user.id,
        action="document_deletion",
        target=f"File: {doc.name}"
    )
    db.add(audit)
    
    # Delete from database
    db.delete(doc)
    db.commit()
    
    return {"detail": f"Document '{doc.name}' and all associated index mappings deleted successfully"}
