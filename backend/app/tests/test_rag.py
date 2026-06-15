import pytest
from app.services.rag_service import rag_service

def test_local_llm_fallback():
    prompt = """
You are an advanced Intelligence Analyst AI Assistant. Use ONLY the provided sources.
Query: Find international news.

Sources:
[Source ID: 44] (Source Details: Document: news.pdf, Page: 2)
Content: International reports outline a security breach.
"""
    # Fallback summarizes source chunks directly
    ans = rag_service.query_local_llm(prompt)
    
    assert "Analysis Summary" in ans or "Source 44" in ans or "International" in ans
