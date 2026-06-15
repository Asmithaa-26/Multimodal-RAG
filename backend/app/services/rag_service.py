import os
import re
import requests
from typing import List, Dict, Any, Tuple
from sqlalchemy.orm import Session
from sentence_transformers import CrossEncoder

from app.core.config import settings
from app.models.models import DocumentChunk, Document
from app.services.vector_store import vector_store_service
from app.schemas.schemas import Citation, SearchResultItem

class RAGService:
    def __init__(self):
        self._reranker = None

    @property
    def reranker(self):
        """Lazily initialize a local CrossEncoder reranker (approx 80MB size, offline)."""
        if self._reranker is None:
            try:
                os.environ["HF_HOME"] = settings.MODEL_DIR
                # Use a fast, lightweight cross-encoder model
                self._reranker = CrossEncoder(
                    "cross-encoder/ms-marco-MiniLM-L-6-v2", 
                    cache_folder=settings.MODEL_DIR
                )
            except Exception:
                # Fallback to no reranking (returns vector scores directly)
                self._reranker = None
        return self._reranker

    def retrieve_chunks(self, query: str, db: Session, file_type_filter: str = None, top_k: int = 5) -> List[SearchResultItem]:
        """
        Performs hybrid retrieval:
        1. Fetch candidates from vector database (ChromaDB)
        2. Fetch candidates from database using keyword matching (BM25/FTS fallback)
        3. Deduplicate and merge candidates
        4. Rerank using local Cross-Encoder
        5. Return Top-K results mapped to database citations
        """
        # 1. Retrieve candidates from ChromaDB (Fetch more than top_k for reranking)
        vector_candidates = vector_store_service.search_text(
            query=query, 
            file_type_filter=file_type_filter, 
            top_k=20
        )
        
        # 2. Key-word candidates from DB SQL Search (Simple BM25-like SQL filtering)
        db_candidates = []
        words = [w.strip() for w in query.split() if len(w.strip()) > 3]
        if words:
            query_filter = "%" + "%".join(words[:3]) + "%" # Match first 3 terms
            sql_chunks = db.query(DocumentChunk).filter(DocumentChunk.content.ilike(query_filter)).limit(10).all()
            for chunk in sql_chunks:
                # Mock Chroma representation
                db_candidates.append({
                    "chunk_id": chunk.id,
                    "content": chunk.content,
                    "score": 0.5, # Default search score
                    "metadata": {
                        "document_id": chunk.document_id,
                        "file_type": chunk.document.file_type,
                        "page_num": chunk.page_num,
                        "timestamp_start": chunk.timestamp_start,
                        "timestamp_end": chunk.timestamp_end,
                        "image_id": chunk.image_id,
                        "confidence_score": chunk.confidence_score
                    }
                })

        # 3. Deduplicate candidates by chunk ID
        merged_candidates = {}
        for c in vector_candidates + db_candidates:
            merged_candidates[c["chunk_id"]] = c
            
        candidate_list = list(merged_candidates.values())
        if not candidate_list:
            return []

        # 4. Rerank candidates using Cross-Encoder
        if self.reranker and len(candidate_list) > 1:
            pairs = [[query, c["content"]] for c in candidate_list]
            rerank_scores = self.reranker.predict(pairs)
            
            for idx, score in enumerate(rerank_scores):
                # Normalize cross-encoder score to [0,1]
                # Logit-like mapping or simple sigmoid
                import numpy as np
                sig_score = float(1.0 / (1.0 + np.exp(-score)))
                candidate_list[idx]["score"] = sig_score
                
            # Sort by reranked score
            candidate_list.sort(key=lambda x: x["score"], reverse=True)
        else:
            # Sort by vector/database search score
            candidate_list.sort(key=lambda x: x["score"], reverse=True)
            
        # 5. Extract top_k and map to database objects
        top_candidates = candidate_list[:top_k]
        results = []
        
        for item in top_candidates:
            chunk_id = item["chunk_id"]
            meta = item["metadata"]
            
            # Fetch document details from SQLite/PostgreSQL
            doc = db.query(Document).filter(Document.id == int(meta["document_id"])).first()
            doc_name = doc.name if doc else f"Document #{meta['document_id']}"
            
            citation = Citation(
                chunk_id=chunk_id,
                document_id=int(meta["document_id"]),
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
                chunk_id=chunk_id,
                content=item["content"],
                citation=citation
            ))
            
        return results

    def query_local_llm(self, prompt: str) -> str:
        """Calls the local Ollama Llama3.1 instance, falling back to rule-based synthesis if unavailable."""
        try:
            # Call Ollama API
            url = f"{settings.OLLAMA_BASE_URL}/api/generate"
            payload = {
                "model": settings.LLM_MODEL_NAME,
                "prompt": prompt,
                "stream": False,
                "options": {
                    "temperature": 0.2,
                    "top_p": 0.9
                }
            }
            
            response = requests.post(url, json=payload, timeout=15)
            if response.status_code == 200:
                return response.json().get("response", "").strip()
        except Exception:
            pass
            
        # Offline rule-based fallback if Ollama service is not running
        # Synthesizes a structured response from the prompt context using regex
        context_matches = re.findall(r"\[Source ID: (\d+)\]:\s*(.*?)(?=\n\[Source ID:|\n\n|\Z)", prompt, re.DOTALL)
        if context_matches:
            reply = "### Intelligence Analysis Summary (Offline Fallback Engine)\n\n"
            reply += "Based on local intelligence files, the following parameters were retrieved:\n\n"
            for src_id, text in context_matches[:3]:
                snippet = text.strip()[:200] + "..." if len(text.strip()) > 200 else text.strip()
                reply += f"- **Information from [Chunk {src_id}]**: \"{snippet}\"\n"
            reply += "\n*Note: To enable LLM reasoning, ensure the Ollama service is active and the Llama 3.1 model is loaded.*"
            return reply
            
        return "Offline RAG system is active. No context was available to synthesize an answer."

    def answer_query(self, query: str, db: Session, file_type_filter: str = None) -> Tuple[str, List[Citation]]:
        """
        Executes the full RAG pipeline: retrieves chunks, reranks them, constructs prompt,
        queries the local LLM, and formats the output with relevant citations.
        """
        # 1. Retrieve the top 5 chunks
        search_results = self.retrieve_chunks(query, db, file_type_filter=file_type_filter, top_k=5)
        
        if not search_results:
            return "No matching records or files were found in the intelligence archive.", []
            
        # 2. Build LLM Context
        context_parts = []
        for r in search_results:
            citation = r.citation
            source_info = f"Document: {citation.document_name} ({citation.file_type.upper()})"
            if citation.page_num:
                source_info += f", Page: {citation.page_num}"
            if citation.timestamp_start is not None:
                source_info += f", Time: {citation.timestamp_start:.1f}s - {citation.timestamp_end:.1f}s"
            if citation.image_id:
                source_info += f", Image ID: {citation.image_id}"
                
            context_parts.append(
                f"[Source ID: {citation.chunk_id}] (Source Details: {source_info})\n"
                f"Content: {r.content}\n"
            )
            
        context_str = "\n---\n".join(context_parts)
        
        # 3. Create System Instructions and Prompt
        prompt = (
            "You are an advanced Intelligence Analyst AI Assistant. Use ONLY the provided sources below to answer the query.\n"
            "Every statement in your response MUST be strictly grounded in the sources. You MUST cite your source by appending the Source ID "
            "in square brackets at the end of the sentence (e.g. [Source ID: 42]). Do not cite sources not listed in the context.\n"
            "If the sources do not contain enough information to answer the question, state that clearly.\n\n"
            f"Query: {query}\n\n"
            "Sources:\n"
            f"{context_str}\n\n"
            "Answer (grounded, structured, concise, with citations):"
        )
        
        # 4. Generate LLM Answer
        answer = self.query_local_llm(prompt)
        
        # 5. Extract citations actually used in LLM response
        used_source_ids = [int(sid) for sid in re.findall(r"\[Source ID:\s*(\d+)\]", answer)]
        
        # If the LLM failed to write citations, fallback to attaching all retrieved citations
        citations = []
        seen_chunks = set()
        
        # Add citations for chunks the LLM explicitly cited
        for r in search_results:
            if r.chunk_id in used_source_ids and r.chunk_id not in seen_chunks:
                citations.append(r.citation)
                seen_chunks.add(r.chunk_id)
                
        # If no explicit citations are found, include all retrieved top-3 sources
        if not citations:
            for r in search_results[:3]:
                citations.append(r.citation)
                
        # Standardize LLM citations syntax to [Chunk X] for UI rendering
        # Replace "[Source ID: 12]" with "[Source 12]"
        answer = re.sub(r"\[Source ID:\s*(\d+)\]", r"[Source \1]", answer)
        
        return answer, citations

rag_service = RAGService()
