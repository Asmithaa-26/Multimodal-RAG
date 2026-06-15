import spacy
from sqlalchemy.orm import Session
from typing import List, Dict, Tuple, Any
from app.models.models import Entity, Relationship, DocumentChunk, entity_mentions

class KnowledgeGraphService:
    def __init__(self):
        self._nlp = None

    @property
    def nlp(self):
        """Lazily load spaCy model."""
        if self._nlp is None:
            try:
                self._nlp = spacy.load("en_core_web_sm")
            except OSError:
                # Fallback if model isn't downloaded yet (e.g., in a simple testing environment)
                try:
                    import subprocess
                    subprocess.run(["python", "-m", "spacy", "download", "en_core_web_sm"], check=True)
                    self._nlp = spacy.load("en_core_web_sm")
                except Exception:
                    # Return a dummy NLP class if download fails
                    class DummyNLP:
                        def __call__(self, text):
                            class DummyDoc:
                                ents = []
                            return DummyDoc()
                    self._nlp = DummyNLP()
        return self._nlp

    def extract_entities_and_relations(self, text: str, db: Session, chunk_id: int):
        """
        Extracts named entities from a chunk of text, saves them to the DB,
        and creates connections between entities appearing in the same chunk.
        """
        doc = self.nlp(text)
        extracted_entities = []
        
        # Map spaCy entity labels to our standard types
        type_mapping = {
            "PERSON": "Person",
            "ORG": "Organization",
            "GPE": "Location",
            "LOC": "Location",
            "DATE": "Date",
            "EVENT": "Event",
            "FAC": "Location",
            "LAW": "Technology/Law",
            "PRODUCT": "Technology/Law"
        }
        
        # 1. Extract and upsert Entities
        for ent in doc.ents:
            ent_type = type_mapping.get(ent.label_, "Other")
            ent_name = ent.text.strip()
            
            # Skip very short or unhelpful entities
            if len(ent_name) < 2 or ent_type == "Other":
                continue
                
            # Check if entity already exists in DB
            db_entity = db.query(Entity).filter(Entity.name == ent_name).first()
            if not db_entity:
                db_entity = Entity(
                    name=ent_name,
                    type=ent_type,
                    description=f"Extracted entity of type {ent_type}."
                )
                db.add(db_entity)
                db.flush() # Populate ID
                
            extracted_entities.append(db_entity)
            
            # Associate entity with this document chunk (entity mention)
            # Fetch chunk and append to association
            chunk = db.query(DocumentChunk).filter(DocumentChunk.id == chunk_id).first()
            if chunk and db_entity not in chunk.entities:
                chunk.entities.append(db_entity)
                db.add(chunk)
        
        # 2. Extract Relationships (Co-occurrence in the same chunk)
        # If Person + Location -> LOCATED_IN
        # If Person + Organization -> EMPLOYEE_OF
        # Otherwise -> ASSOCIATED_WITH
        db.flush()
        
        if len(extracted_entities) > 1:
            for i in range(len(extracted_entities)):
                for j in range(i + 1, len(extracted_entities)):
                    e1 = extracted_entities[i]
                    e2 = extracted_entities[j]
                    
                    if e1.id == e2.id:
                        continue
                        
                    # Determine relationship type
                    rel_type = "ASSOCIATED_WITH"
                    desc = f"Mentioned together in chunk #{chunk_id}."
                    
                    if e1.type == "Person" and e2.type == "Location":
                        rel_type = "LOCATED_IN"
                    elif e2.type == "Person" and e1.type == "Location":
                        # Swap so Person is source, Location is target
                        e1, e2 = e2, e1
                        rel_type = "LOCATED_IN"
                    elif e1.type == "Person" and e2.type == "Organization":
                        rel_type = "EMPLOYEE_OF"
                    elif e2.type == "Person" and e1.type == "Organization":
                        e1, e2 = e2, e1
                        rel_type = "EMPLOYEE_OF"
                    elif e1.type == "Organization" and e2.type == "Location":
                        rel_type = "BASED_IN"
                    elif e2.type == "Organization" and e1.type == "Location":
                        e1, e2 = e2, e1
                        rel_type = "BASED_IN"

                    # Check if relationship already exists
                    db_rel = db.query(Relationship).filter(
                        Relationship.source_entity_id == e1.id,
                        Relationship.target_entity_id == e2.id,
                        Relationship.type == rel_type
                    ).first()
                    
                    if not db_rel:
                        db_rel = Relationship(
                            source_entity_id=e1.id,
                            target_entity_id=e2.id,
                            type=rel_type,
                            description=desc,
                            confidence=0.8
                        )
                        db.add(db_rel)
                        
        try:
            db.commit()
        except Exception:
            db.rollback()

    def get_graph_data(self, db: Session) -> Dict[str, Any]:
        """
        Retrieves all entities and relationships formatted for visualization:
        nodes = list of {"id": str, "label": str, "type": str, "description": str}
        edges = list of {"source": str, "target": str, "label": str, "confidence": float}
        """
        entities = db.query(Entity).all()
        relationships = db.query(Relationship).all()
        
        nodes = []
        for ent in entities:
            nodes.append({
                "id": f"entity_{ent.id}",
                "label": ent.name,
                "type": ent.type,
                "description": ent.description
            })
            
        edges = []
        for rel in relationships:
            edges.append({
                "source": f"entity_{rel.source_entity_id}",
                "target": f"entity_{rel.target_entity_id}",
                "label": rel.type,
                "confidence": rel.confidence
            })
            
        return {"nodes": nodes, "edges": edges}

kg_service = KnowledgeGraphService()
