import os
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from sqlalchemy import func
from typing import List

from app.core.database import get_db
from app.core.security import RoleChecker
from app.models.models import User, AuditLog, Document, DocumentChunk, Entity, Relationship
from app.schemas.schemas import AuditLogOut, SystemStats, GraphData
from app.services.knowledge_graph import kg_service

router = APIRouter(prefix="/admin", tags=["Administration"])

def get_directory_size(path: str) -> int:
    """Helper to calculate disk space usage for uploaded datasets."""
    total_size = 0
    if not os.path.exists(path):
        return 0
    for dirpath, dirnames, filenames in os.walk(path):
        for f in filenames:
            fp = os.path.join(dirpath, f)
            if os.path.exists(fp):
                total_size += os.path.getsize(fp)
    return total_size

@router.get("/audit-logs", response_model=List[AuditLogOut])
def get_audit_logs(
    limit: int = 100,
    db: Session = Depends(get_db),
    current_user = Depends(RoleChecker(["admin"]))
):
    """Retrieves list of system audit logs (Admin only)."""
    logs = db.query(AuditLog).order_by(AuditLog.timestamp.desc()).limit(limit).all()
    
    # Format log response to include usernames
    formatted = []
    for log in logs:
        username = log.user.username if log.user else "System"
        formatted.append(AuditLogOut(
            id=log.id,
            user_id=log.user_id,
            username=username,
            action=log.action,
            target=log.target,
            ip_address=log.ip_address,
            timestamp=log.timestamp
        ))
    return formatted

@router.get("/stats", response_model=SystemStats)
def get_system_stats(
    db: Session = Depends(get_db),
    current_user = Depends(RoleChecker(["admin", "analyst"]))
):
    """Retrieves operational storage and metadata stats (Analyst/Admin)."""
    total_users = db.query(User).count()
    total_docs = db.query(Document).count()
    total_chunks = db.query(DocumentChunk).count()
    total_entities = db.query(Entity).count()
    total_relationships = db.query(Relationship).count()
    
    # Calculate file type breakdown
    type_counts = db.query(
        Document.file_type, 
        func.count(Document.id)
    ).group_by(Document.file_type).all()
    
    documents_by_type = {t[0]: t[1] for t in type_counts}
    
    # Calculate folder sizes on disk
    upload_size = get_directory_size(settings.UPLOAD_DIR)
    model_size = get_directory_size(settings.MODEL_DIR)
    total_storage = upload_size + model_size
    
    return SystemStats(
        total_users=total_users,
        total_documents=total_docs,
        total_chunks=total_chunks,
        total_entities=total_entities,
        total_relationships=total_relationships,
        storage_size_bytes=total_storage,
        documents_by_type=documents_by_type
    )

@router.get("/graph", response_model=GraphData)
def get_knowledge_graph(
    db: Session = Depends(get_db),
    current_user = Depends(RoleChecker(["admin", "analyst"]))
):
    """Retrieves entity relationship node-link model for SVG chart rendering."""
    graph_data = kg_service.get_graph_data(db)
    return GraphData(
        nodes=graph_data["nodes"],
        edges=graph_data["edges"]
    )
