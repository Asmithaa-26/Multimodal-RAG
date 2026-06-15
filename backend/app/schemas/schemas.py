from datetime import datetime
from typing import List, Optional, Any
from pydantic import BaseModel, Field

# User & Auth schemas
class UserCreate(BaseModel):
    username: str = Field(..., min_length=3, max_length=50)
    password: str = Field(..., min_length=6)
    role: Optional[str] = "viewer" # admin, analyst, viewer

class UserLogin(BaseModel):
    username: str
    password: str

class UserOut(BaseModel):
    id: int
    username: str
    role: str
    is_active: bool
    created_at: datetime

    class Config:
        from_attributes = True

class Token(BaseModel):
    access_token: str
    token_type: str
    role: str
    username: str

class TokenData(BaseModel):
    username: Optional[str] = None

# Audit Log schemas
class AuditLogOut(BaseModel):
    id: int
    user_id: Optional[int]
    username: Optional[str] = None
    action: str
    target: Optional[str]
    ip_address: Optional[str]
    timestamp: datetime

    class Config:
        from_attributes = True

# Document schemas
class DocumentOut(BaseModel):
    id: int
    name: str
    file_type: str
    status: str
    is_encrypted: bool
    created_at: datetime

    class Config:
        from_attributes = True

class DocumentChunkOut(BaseModel):
    id: int
    chunk_index: int
    content: str
    page_num: Optional[int] = None
    timestamp_start: Optional[float] = None
    timestamp_end: Optional[float] = None
    image_id: Optional[str] = None
    confidence_score: float

    class Config:
        from_attributes = True

class DocumentDetail(DocumentOut):
    chunks: List[DocumentChunkOut] = []

    class Config:
        from_attributes = True

# Search and Citation schemas
class QueryRequest(BaseModel):
    query: str
    modality: str = "text" # text, image, audio
    filter_type: Optional[str] = None # pdf, docx, image, audio, or null
    top_k: Optional[int] = 5

class Citation(BaseModel):
    chunk_id: int
    document_id: int
    document_name: str
    file_type: str
    page_num: Optional[int] = None
    timestamp_start: Optional[float] = None
    timestamp_end: Optional[float] = None
    image_id: Optional[str] = None
    confidence_score: float
    score: float # retrieval similarity score

class SearchResultItem(BaseModel):
    chunk_id: int
    content: str
    citation: Citation

class SearchResponse(BaseModel):
    query: str
    results: List[SearchResultItem]

# Chat schemas
class MessageCreate(BaseModel):
    content: str

class MessageOut(BaseModel):
    id: int
    role: str
    content: str
    created_at: datetime
    feedback: Optional[str] = None
    feedback_text: Optional[str] = None
    citations: List[Citation] = []

    class Config:
        from_attributes = True

class ConversationOut(BaseModel):
    id: int
    title: str
    created_at: datetime

    class Config:
        from_attributes = True

class ChatRequest(BaseModel):
    message: str
    stream: Optional[bool] = False

class ChatResponse(BaseModel):
    answer: str
    citations: List[Citation]

class FeedbackSubmit(BaseModel):
    feedback: str # thumbs_up, thumbs_down
    feedback_text: Optional[str] = None

# Knowledge Graph schemas
class Node(BaseModel):
    id: str
    label: str
    type: str # Person, Organization, Location, Event, Technology, File
    description: Optional[str] = None

class Edge(BaseModel):
    source: str
    target: str
    label: str # CONNECTED_TO, IN_FILE, etc.
    confidence: float

class GraphData(BaseModel):
    nodes: List[Node]
    edges: List[Edge]

# Admin Dashboard Stats
class SystemStats(BaseModel):
    total_users: int
    total_documents: int
    total_chunks: int
    total_entities: int
    total_relationships: int
    storage_size_bytes: int
    documents_by_type: dict
