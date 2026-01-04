import torch
from transformers import AutoTokenizer, AutoModelForSequenceClassification
from sentence_transformers import SentenceTransformer
import numpy as np
from typing import List, Dict
from src.config import settings

class SentimentAnalyzer:
    def __init__(self):
        self.tokenizer = AutoTokenizer.from_pretrained(settings.finbert_model)
        self.model = AutoModelForSequenceClassification.from_pretrained(settings.finbert_model)
        self.model.eval()

    def analyze(self, text: str) -> Dict[str, float]:
        inputs = self.tokenizer(text, return_tensors="pt", truncation=True, max_length=512)

        with torch.no_grad():
            outputs = self.model(**inputs)
            predictions = torch.nn.functional.softmax(outputs.logits, dim=-1)

        labels = ["negative", "neutral", "positive"]
        scores = predictions[0].tolist()

        sentiment_dict = dict(zip(labels, scores))
        sentiment_dict["compound"] = scores[2] - scores[0]

        return sentiment_dict

class EmbeddingGenerator:
    def __init__(self):
        self.model = SentenceTransformer(settings.embedding_model)

    def generate_embeddings(self, texts: List[str]) -> np.ndarray:
        embeddings = self.model.encode(texts, convert_to_numpy=True)
        return embeddings

    def generate_embedding(self, text: str) -> List[float]:
        embedding = self.model.encode([text], convert_to_numpy=True)[0]
        return embedding.tolist()
