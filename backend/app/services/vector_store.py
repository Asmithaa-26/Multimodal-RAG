import chromadb
from chromadb.config import Settings as ChromaSettings
from typing import List, Dict, Any, Optional

from app.core.config import settings
from app.services.embeddings import embedding_service

class VectorStoreService:
    def __init__(self):
        self._client = None
        self._text_collection = None
        self._image_collection = None

    @property
    def client(self):
        """Lazily initialize ChromaDB client."""
        if self._client is None:
            # Connect to ChromaDB container running on localhost/docker
            # Support both HTTP client and local client for testing robustness
            try:
                self._client = chromadb.HttpClient(
                    host=settings.CHROMA_HOST, 
                    port=settings.CHROMA_PORT,
                    settings=ChromaSettings(allow_reset=True)
                )
            except Exception:
                # Local persistent client fallback for testing
                import pathlib
                db_dir = pathlib.Path(settings.MODEL_DIR).parent / "chroma_local"
                db_dir.mkdir(parents=True, exist_ok=True)
                self._client = chromadb.PersistentClient(path=str(db_dir))
        return self._client

    @property
    def text_collection(self):
        """Collection for BGE embeddings of text (PDF, DOCX, Audio transcripts, OCR)."""
        if self._text_collection is None:
            self._text_collection = self.client.get_or_create_collection(
                name="text_chunks", 
                metadata={"hnsw:space": "cosine"}
            )
        return self._text_collection

    @property
    def image_collection(self):
        """Collection for CLIP embeddings of images."""
        if self._image_collection is None:
            self._image_collection = self.client.get_or_create_collection(
                name="image_chunks",
                metadata={"hnsw:space": "cosine"}
            )
        return self._image_collection

    def add_text_chunks(self, chunks: List[Dict[str, Any]]):
        """
        Adds a list of chunks to the text collection.
        Each chunk is a dict containing:
        - id: unique string chunk id
        - document_id: int
        - content: raw string text
        - file_type: pdf, docx, image, audio
        - page_num: optional int
        - timestamp_start: optional float
        - timestamp_end: optional float
        - confidence_score: float
        """
        ids = [str(c["id"]) for c in chunks]
        documents = [c["content"] for c in chunks]
        
        # Precompute embeddings locally
        embeddings = embedding_service.get_text_embeddings(documents)
        
        metadatas = []
        for c in chunks:
            meta = {
                "document_id": c["document_id"],
                "file_type": c["file_type"],
                "confidence_score": c.get("confidence_score", 1.0)
            }
            if c.get("page_num") is not None:
                meta["page_num"] = c["page_num"]
            if c.get("timestamp_start") is not None:
                meta["timestamp_start"] = c["timestamp_start"]
            if c.get("timestamp_end") is not None:
                meta["timestamp_end"] = c["timestamp_end"]
            if c.get("image_id") is not None:
                meta["image_id"] = str(c["image_id"])
            metadatas.append(meta)

        self.text_collection.add(
            ids=ids,
            embeddings=embeddings,
            metadatas=metadatas,
            documents=documents
        )

    def add_image_chunk(self, chunk_id: str, document_id: int, image_path: str, image_id: str):
        """
        Generates CLIP embedding for an image and adds it to the image collection.
        """
        embedding = embedding_service.get_clip_image_embedding(image_path)
        self.image_collection.add(
            ids=[str(chunk_id)],
            embeddings=[embedding],
            metadatas=[{
                "document_id": document_id,
                "image_id": image_id,
                "file_type": "image",
                "image_path": image_path
            }],
            documents=[f"Image file: {os.path.basename(image_path)}"]
        )

    def search_text(self, query: str, file_type_filter: Optional[str] = None, top_k: int = 5) -> List[Dict[str, Any]]:
        """
        Queries the BGE text collection.
        """
        query_vector = embedding_service.get_text_embedding(query)
        
        where = {}
        if file_type_filter:
            where["file_type"] = file_type_filter
            
        results = self.text_collection.query(
            query_embeddings=[query_vector],
            n_results=top_k,
            where=where if where else None
        )
        
        return self._format_chroma_results(results)

    def search_images_by_text(self, query_text: str, top_k: int = 5) -> List[Dict[str, Any]]:
        """
        Queries the CLIP image collection using a text prompt.
        """
        query_vector = embedding_service.get_clip_text_embedding(query_text)
        results = self.image_collection.query(
            query_embeddings=[query_vector],
            n_results=top_k
        )
        return self._format_chroma_results(results)

    def search_images_by_image(self, image_path: str, top_k: int = 5) -> List[Dict[str, Any]]:
        """
        Queries the CLIP image collection using an image input.
        """
        query_vector = embedding_service.get_clip_image_embedding(image_path)
        results = self.image_collection.query(
            query_embeddings=[query_vector],
            n_results=top_k
        )
        return self._format_chroma_results(results)

    def _format_chroma_results(self, results) -> List[Dict[str, Any]]:
        """Converts raw Chroma query outputs into a standardized list of dicts."""
        formatted = []
        if not results or "ids" not in results or not results["ids"][0]:
            return formatted
            
        for i in range(len(results["ids"][0])):
            distance = results["distances"][0][i] if "distances" in results else 1.0
            # Cosine similarity is 1 - Cosine Distance
            similarity_score = max(0.0, min(1.0, 1.0 - distance))
            
            item = {
                "chunk_id": int(results["ids"][0][i]),
                "content": results["documents"][0][i],
                "score": similarity_score,
                "metadata": results["metadatas"][0][i]
            }
            formatted.append(item)
            
        return formatted

    def delete_document_vectors(self, document_id: int):
        """Deletes all vector embeddings associated with a given document ID."""
        self.text_collection.delete(where={"document_id": document_id})
        self.image_collection.delete(where={"document_id": document_id})

vector_store_service = VectorStoreService()
