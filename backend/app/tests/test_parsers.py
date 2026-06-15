import pytest
from app.services.document_parser import DocumentParser

def test_recursive_character_splitter():
    text = "Line 1\n\nLine 2 is somewhat longer.\nLine 3 is here."
    chunks = DocumentParser.split_text(text, chunk_size=30, chunk_overlap=5)
    
    assert len(chunks) > 0
    # Every chunk should be bounded by chunk_size
    for chunk in chunks:
        assert len(chunk) <= 30
        
def test_docx_parser_fallback():
    # Attempting to load docx should fail gracefully if file doesn't exist, throwing ValueError
    parser = DocumentParser()
    with pytest.raises(ValueError):
        parser.process_document("nonexistent.docx", "docx")
