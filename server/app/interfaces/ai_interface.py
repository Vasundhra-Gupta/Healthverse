from abc import ABC, abstractmethod

class AIInterface(ABC):
    @abstractmethod
    def extract_text(self, file_path: str) -> str:
        pass

    @abstractmethod
    def generate_embeddings_and_store(self, user_id: str, document_id: str, text: str) -> dict:
        pass

    @abstractmethod
    def query_rag_pipeline(self, user_id: str, query: str) -> dict:
        pass