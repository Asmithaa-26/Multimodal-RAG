import os
import easyocr
import numpy as np
from typing import Dict, Any, List

class OCRService:
    def __init__(self):
        self._reader = None

    @property
    def reader(self):
        """Lazily initialize EasyOCR Reader so that startup is fast and works offline."""
        if self._reader is None:
            # EasyOCR downloads models to ~/.EasyOCR/ by default.
            # We can override or let it use the default local folder.
            self._reader = easyocr.Reader(['en'], gpu=False) # CPU by default for stability, can be toggled
        return self._reader

    def extract_text(self, image_path: str) -> Dict[str, Any]:
        """
        Extracts text from an image.
        Returns a dictionary:
        - content: full string of text found
        - words: list of dictionaries detailing each word, bounding box, and confidence
        - confidence: mean confidence score of the extraction
        """
        if not os.path.exists(image_path):
            raise FileNotFoundError(f"Image not found at path: {image_path}")
            
        try:
            # Perform OCR read
            results = self.reader.readtext(image_path)
            
            full_text_list = []
            words_details = []
            confidences = []
            
            for bbox, text, conf in results:
                # bbox is list of 4 points: [[x,y], [x,y], [x,y], [x,y]]
                full_text_list.append(text)
                confidences.append(float(conf))
                words_details.append({
                    "text": text,
                    "bbox": [[int(pt[0]), int(pt[1])] for pt in bbox],
                    "confidence": float(conf)
                })
                
            mean_conf = float(np.mean(confidences)) if confidences else 1.0
            
            return {
                "content": "\n".join(full_text_list),
                "words": words_details,
                "confidence": mean_conf
            }
        except Exception as e:
            # Fallback mock for testing environment if easyocr dependencies fail
            return {
                "content": f"[OCR Failed or Mocked] This is fallback text for image {os.path.basename(image_path)}",
                "words": [],
                "confidence": 0.5,
                "error": str(e)
            }

ocr_service = OCRService()
