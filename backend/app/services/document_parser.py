import os
import fitz  # PyMuPDF
from docx import Document as DocxDocument
from typing import List, Dict, Any

class DocumentParser:
    @staticmethod
    def parse_pdf(file_path: str) -> List[Dict[str, Any]]:
        """
        Parses a PDF file and returns a list of dictionaries containing:
        - page_num: 1-indexed page number
        - content: extracted text
        """
        pages = []
        try:
            doc = fitz.open(file_path)
            for page_idx in range(len(doc)):
                page = doc.load_page(page_idx)
                text = page.get_text()
                if text.strip():
                    pages.append({
                        "page_num": page_idx + 1,
                        "content": text.strip()
                    })
            doc.close()
        except Exception as e:
            raise ValueError(f"Failed to parse PDF: {str(e)}")
        return pages

    @staticmethod
    def parse_docx(file_path: str) -> List[Dict[str, Any]]:
        """
        Parses a DOCX file and returns content. Since DOCX doesn't have native 
        strict pages like PDF, we partition by paragraphs or sections.
        """
        pages = []
        try:
            doc = DocxDocument(file_path)
            current_chunk = []
            paragraph_count = 0
            pseudo_page = 1
            
            for para in doc.paragraphs:
                if para.text.strip():
                    current_chunk.append(para.text.strip())
                    paragraph_count += 1
                    
                    # Create a "pseudo-page" or chunk every 5 substantial paragraphs
                    if paragraph_count >= 5:
                        pages.append({
                            "page_num": pseudo_page,
                            "content": "\n".join(current_chunk)
                        })
                        current_chunk = []
                        paragraph_count = 0
                        pseudo_page += 1
            
            # Catch remaining paragraphs
            if current_chunk:
                pages.append({
                    "page_num": pseudo_page,
                    "content": "\n".join(current_chunk)
                })
        except Exception as e:
            raise ValueError(f"Failed to parse DOCX: {str(e)}")
        return pages

    @staticmethod
    def split_text(text: str, chunk_size: int = 500, chunk_overlap: int = 100) -> List[str]:
        """
        Recursive character text splitter implementation.
        Splits text by double newlines, single newlines, spaces, and finally characters.
        """
        if len(text) <= chunk_size:
            return [text]
            
        chunks = []
        start = 0
        while start < len(text):
            # Define end boundary
            end = min(start + chunk_size, len(text))
            
            # If we aren't at the end of the text, try to find a clean boundary
            if end < len(text):
                # Search backwards for double newline, newline, or space
                chunk_str = text[start:end]
                boundary_idx = -1
                
                # Check for double newline
                boundary_idx = chunk_str.rfind("\n\n")
                if boundary_idx == -1 or boundary_idx < chunk_size // 2:
                    # Check for single newline
                    boundary_idx = chunk_str.rfind("\n")
                if boundary_idx == -1 or boundary_idx < chunk_size // 2:
                    # Check for space
                    boundary_idx = chunk_str.rfind(" ")
                    
                if boundary_idx != -1 and boundary_idx > 0:
                    end = start + boundary_idx
            
            chunks.append(text[start:end].strip())
            
            # Move start forward by chunk_size - overlap
            start = end - chunk_overlap if end < len(text) else end
            if start >= len(text) or chunk_size <= chunk_overlap:
                break
                
        return [c for c in chunks if c]

    def process_document(self, file_path: str, file_type: str, chunk_size: int = 500, chunk_overlap: int = 100) -> List[Dict[str, Any]]:
        """
        Main entrypoint. Parses document and splits each page/section into chunks.
        Returns a list of dicts with keys: chunk_index, content, page_num.
        """
        if file_type.lower() == "pdf":
            parsed_pages = self.parse_pdf(file_path)
        elif file_type.lower() in ["docx", "doc"]:
            parsed_pages = self.parse_docx(file_path)
        else:
            raise ValueError(f"Unsupported document file type: {file_type}")
            
        final_chunks = []
        chunk_idx = 0
        
        for page in parsed_pages:
            raw_text = page["content"]
            page_num = page["page_num"]
            
            split_chunks = self.split_text(raw_text, chunk_size, chunk_overlap)
            for content in split_chunks:
                final_chunks.append({
                    "chunk_index": chunk_idx,
                    "content": content,
                    "page_num": page_num
                })
                chunk_idx += 1
                
        return final_chunks
