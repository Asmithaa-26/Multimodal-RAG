import pytest
from app.services.vector_store import vector_store_service
from app.services.embeddings import embedding_service

def test_embeddings_generation():
    text = "Query test content"
    emb = embedding_service.get_text_embedding(text)
    
    assert len(emb) == 1024 # BGE dimension
    assert isinstance(emb[0], float)

def test_clip_image_generation():
    # Clip returns 512 dimensions for text/image mapping
    text = "Image tag description"
    emb = embedding_service.get_clip_text_embedding(text)
    
    assert len(emb) == 512
    assert isinstance(emb[0], float)
