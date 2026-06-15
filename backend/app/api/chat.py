from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List

from app.core.database import get_db
from app.core.security import get_current_user
from app.models.models import Conversation, Message, MessageCitation, DocumentChunk, Document, AuditLog
from app.schemas.schemas import ConversationOut, MessageOut, ChatRequest, FeedbackSubmit
from app.services.rag_service import rag_service

router = APIRouter(prefix="/chat", tags=["Conversational RAG"])

@router.post("/conversations", response_model=ConversationOut, status_code=status.HTTP_201_CREATED)
def create_conversation(title: str = "New Analysis Session", db: Session = Depends(get_db), current_user = Depends(get_current_user)):
    """Creates a new analysis session conversation."""
    conv = Conversation(user_id=current_user.id, title=title)
    db.add(conv)
    db.commit()
    db.refresh(conv)
    return conv

@router.get("/conversations", response_model=List[ConversationOut])
def list_conversations(db: Session = Depends(get_db), current_user = Depends(get_current_user)):
    """Lists all active conversations for the authenticated user."""
    return db.query(Conversation).filter(Conversation.user_id == current_user.id).order_by(Conversation.created_at.desc()).all()

@router.get("/conversations/{conversation_id}/messages", response_model=List[MessageOut])
def get_conversation_messages(conversation_id: int, db: Session = Depends(get_db), current_user = Depends(get_current_user)):
    """Retrieves all message history for a conversation including citation metadata."""
    conv = db.query(Conversation).filter(
        Conversation.id == conversation_id, 
        Conversation.user_id == current_user.id
    ).first()
    if not conv:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Conversation not found")
        
    messages = db.query(Message).filter(Message.conversation_id == conversation_id).order_by(Message.created_at.asc()).all()
    
    # Map raw DB relationships into Pydantic output schemas
    formatted_messages = []
    for msg in messages:
        citations = []
        for cite in msg.citations:
            chunk = cite.chunk
            doc = chunk.document
            citations.append({
                "chunk_id": chunk.id,
                "document_id": doc.id,
                "document_name": doc.name,
                "file_type": doc.file_type,
                "page_num": chunk.page_num,
                "timestamp_start": chunk.timestamp_start,
                "timestamp_end": chunk.timestamp_end,
                "image_id": chunk.image_id,
                "confidence_score": chunk.confidence_score,
                "score": 1.0 # default score for cached citations
            })
            
        formatted_messages.append(MessageOut(
            id=msg.id,
            role=msg.role,
            content=msg.content,
            created_at=msg.created_at,
            feedback=msg.feedback,
            feedback_text=msg.feedback_text,
            citations=citations
        ))
        
    return formatted_messages

@router.post("/conversations/{conversation_id}/messages", response_model=MessageOut)
def send_message(
    conversation_id: int,
    payload: ChatRequest,
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user)
):
    """
    Submits user message, invokes local RAG service to query and rerank citations,
    synthesizes response, and returns assistant message with citation mapping.
    """
    conv = db.query(Conversation).filter(
        Conversation.id == conversation_id, 
        Conversation.user_id == current_user.id
    ).first()
    if not conv:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Conversation not found")

    # 1. Save User Message
    user_msg = Message(
        conversation_id=conversation_id,
        role="user",
        content=payload.message
    )
    db.add(user_msg)
    db.commit()

    # 2. Run RAG Pipeline
    answer, citations = rag_service.answer_query(payload.message, db)

    # 3. Save Assistant Message
    assistant_msg = Message(
        conversation_id=conversation_id,
        role="assistant",
        content=answer
    )
    db.add(assistant_msg)
    db.commit()
    db.refresh(assistant_msg)

    # 4. Save Citations association in database
    for cite in citations:
        citation_entry = MessageCitation(
            message_id=assistant_msg.id,
            chunk_id=cite.chunk_id
        )
        db.add(citation_entry)
    db.commit()

    # 5. Log Search Action
    audit = AuditLog(
        user_id=current_user.id,
        action="conversational_rag",
        target=f"Conv ID: {conversation_id}, Prompt: '{payload.message[:50]}'"
    )
    db.add(audit)
    db.commit()

    # Formulate schema response
    return MessageOut(
        id=assistant_msg.id,
        role=assistant_msg.role,
        content=assistant_msg.content,
        created_at=assistant_msg.created_at,
        citations=citations
    )

@router.post("/messages/{message_id}/feedback", status_code=status.HTTP_200_OK)
def submit_feedback(
    message_id: int,
    payload: FeedbackSubmit,
    db: Session = Depends(get_db),
    current_user = Depends(get_current_user)
):
    """Submits user validation feedback (thumbs up/down) for audit logging."""
    msg = db.query(Message).filter(Message.id == message_id).first()
    if not msg or msg.role != "assistant":
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Assistant message not found")
        
    msg.feedback = payload.feedback
    msg.feedback_text = payload.feedback_text
    db.add(msg)
    
    # Audit log
    audit = AuditLog(
        user_id=current_user.id,
        action="feedback_submission",
        target=f"Message ID: {message_id}, Rating: {payload.feedback}"
    )
    db.add(audit)
    db.commit()
    
    return {"detail": "Feedback submitted successfully"}
