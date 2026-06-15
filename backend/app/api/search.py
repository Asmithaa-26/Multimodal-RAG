import os
import shutil
from fastapi import APIRouter, Depends, UploadFile, File, Form, HTTPException, status
from sqlalchemy.orm import Session
from typing import List, Optional

from app.core.database import get_db
from app.core.security import get_current_user
from app.models.models import AuditLog, Document, DocumentChunk
from app.schemas.schemas import SearchResponse, SearchResultItem, Citation
from app.services.vector_store import vector_store_service
from app.services.embeddings import embedding_service
from app.services.whisper_service import whisper_service

router = APIRouter(prefix="/search", tags=["Cross-Modal Search"])

@router.post("/query", response_model=SearchResponse)
def cross_modal_search(
    query: Optional[str] = Form(None),
    modality: str = Form("text"), # text, image, audio
    filter_type: Optional[str] = Form(None), # pdf, docx, image, audio
    top_k: int = Form(5),
    file: Optional[UploadFile] = File(None),
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user)
):
    """
    Executes cross-modal searches:
    - Text -> PDF/DOCX/Audio (modality=text, query supplied)
    - Text -> Image (modality=image, query supplied)
    - Image -> Image/Document (modality=image/document, image file uploaded)
    - Audio -> Document (modality=audio, audio file uploaded)
    """
    search_query = query or ""
    results = []

    # Save temporary file if uploaded for query processing
    temp_file_path = None
    if file:
        temp_dir = os.path.join(settings.UPLOAD_DIR, "temp")
        os.makedirs(temp_dir, exist_ok=True)
        temp_file_path = os.path.join(temp_dir, f"search_{file.filename}")
        with open(temp_file_path, "wb") as f:
            shutil.copyfileobj(file.file, f)

    try:
        # Scenario A: Audio query file uploaded
        # 1. Transcribe query audio
        # 2. Run text-based query on transcription
        if file and modality == "audio":
            transcription_res = whisper_service.transcribe_audio(temp_file_path)
            search_query = transcription_res["content"]
            if not search_query.strip():
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST, 
                    detail="Uploaded audio file yielded no speech transcription"
                )
            # Proceed with Text search
            chroma_res = vector_store_service.search_text(
                query=search_query, 
                file_type_filter=filter_type, 
                top_k=top_k
            )
            results = _map_chroma_results_to_search_items(chroma_res, db)

        # Scenario B: Image query file uploaded (Image -> Document or Image -> Image)
        elif file and modality == "image":
            # Image -> Image search
            chroma_res = vector_store_service.search_images_by_image(
                image_path=temp_file_path, 
                top_k=top_k
            )
            
            if filter_type == "document":
                # Image -> Document: Find text chunks inside the matching image's documents
                seen_doc_ids = set()
                for img_item in chroma_res:
                    doc_id = img_item["metadata"]["document_id"]
                    if doc_id not in seen_doc_ids:
                        seen_doc_ids.add(doc_id)
                        # Fetch top text chunks from this document
                        chunks = db.query(DocumentChunk).filter(
                            DocumentChunk.document_id == doc_id
                        ).limit(top_k // 2 + 1).all()
                        
                        for chk in chunks:
                            doc_name = db.query(Document).filter(Document.id == doc_id).first().name
                            results.append(SearchResultItem(
                                chunk_id=chk.id,
                                content=chk.content,
                                citation=Citation(
                                    chunk_id=chk.id,
                                    document_id=doc_id,
                                    document_name=doc_name,
                                    file_type=chk.document.file_type,
                                    page_num=chk.page_num,
                                    timestamp_start=chk.timestamp_start,
                                    timestamp_end=chk.timestamp_end,
                                    image_id=chk.image_id,
                                    confidence_score=chk.confidence_score,
                                    score=img_item["score"]
                                )
                            ))
                results = results[:top_k]
            else:
                # Standard Image -> Image chunks mapping
                for item in chroma_res:
                    doc_id = int(item["metadata"]["document_id"])
                    doc = db.query(Document).filter(Document.id == doc_id).first()
                    doc_name = doc.name if doc else "Image Archive"
                    
                    results.append(SearchResultItem(
                        chunk_id=item["chunk_id"],
                        content=f"Image match: {doc_name}",
                        citation=Citation(
                            chunk_id=item["chunk_id"],
                            document_id=doc_id,
                            document_name=doc_name,
                            file_type="image",
                            image_id=item["metadata"].get("image_id"),
                            confidence_score=1.0,
                            score=item["score"]
                        )
                    ))

        # Scenario C: Text Query (Text -> Document or Text -> Image)
        else:
            if not search_query.strip():
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST, 
                    detail="Query string cannot be empty"
                )
                
            if filter_type == "image":
                # Text -> Image (CLIP Text search on images)
                chroma_res = vector_store_service.search_images_by_text(
                    query_text=search_query, 
                    top_k=top_k
                )
                
                for item in chroma_res:
                    doc_id = int(item["metadata"]["document_id"])
                    doc = db.query(Document).filter(Document.id == doc_id).first()
                    doc_name = doc.name if doc else "Image Archive"
                    
                    results.append(SearchResultItem(
                        chunk_id=item["chunk_id"],
                        content=f"Image query match: {doc_name}",
                        citation=Citation(
                            chunk_id=item["chunk_id"],
                            document_id=doc_id,
                            document_name=doc_name,
                            file_type="image",
                            image_id=item["metadata"].get("image_id"),
                            confidence_score=1.0,
                            score=item["score"]
                        )
                    ))
            else:
                # Text -> PDF / DOCX / Audio / OCR
                chroma_res = vector_store_service.search_text(
                    query=search_query, 
                    file_type_filter=filter_type, 
                    top_k=top_k
                )
                results = _map_chroma_results_to_search_items(chroma_res, db)

        # Audit Search operation
        audit = AuditLog(
            user_id=current_user.id,
            action="cross_modal_search",
            target=f"Type: {modality}->{filter_type or 'all'}, Query: '{search_query[:100]}'"
        )
        db.add(audit)
        db.commit()

        return SearchResponse(query=search_query, results=results)

    finally:
        # Clean up temporary query file if exists
        if temp_file_path and os.path.exists(temp_file_path):
            try:
                os.remove(temp_file_path)
            except Exception:
                pass

def _map_chroma_results_to_search_items(chroma_res: List[dict], db: Session) -> List[SearchResultItem]:
    """Helper mapper to connect Chroma metadata with database citation items."""
    results = []
    for item in chroma_res:
        meta = item["metadata"]
        doc_id = int(meta["document_id"])
        doc = db.query(Document).filter(Document.id == doc_id).first()
        doc_name = doc.name if doc else f"Document #{doc_id}"
        
        citation = Citation(
            chunk_id=item["chunk_id"],
            document_id=doc_id,
            document_name=doc_name,
            file_type=meta["file_type"],
            page_num=meta.get("page_num"),
            timestamp_start=meta.get("timestamp_start"),
            timestamp_end=meta.get("timestamp_end"),
            image_id=meta.get("image_id"),
            confidence_score=meta.get("confidence_score", 1.0),
            score=item["score"]
        )
        
        results.append(SearchResultItem(
            chunk_id=item["chunk_id"],
            content=item["content"],
            citation=citation
        ))
    return results
