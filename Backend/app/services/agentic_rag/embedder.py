"""Sentence-embedding model (loaded once, on first use)."""

from __future__ import annotations

import os
import threading
from concurrent.futures import ThreadPoolExecutor

import numpy as np

# sentence-transformers imports TensorFlow if it finds it; we only need PyTorch
os.environ.setdefault("USE_TF", "0")
os.environ.setdefault("USE_TORCH", "1")
os.environ.setdefault("TRANSFORMERS_NO_TF", "1")
os.environ.setdefault("TF_CPP_MIN_LOG_LEVEL", "3")
os.environ.setdefault("TOKENIZERS_PARALLELISM", "false")

from app.services.agentic_rag import settings  # noqa: E402

_model = None
_lock = threading.Lock()


def get_model():
    global _model
    if _model is None:
        with _lock:
            if _model is None:
                from sentence_transformers import SentenceTransformer

                _model = SentenceTransformer(settings.EMBEDDING_MODEL, device="cpu")
    return _model


# All embedding work runs on ONE long-lived thread. PyTorch keeps a pool of processing threads per calling
# thread, and the web server uses a different worker thread for every request, which cost seconds per question.
_worker = ThreadPoolExecutor(max_workers=1, thread_name_prefix="embedder")


def _encode(texts: list[str], batch_size: int) -> np.ndarray:
    vecs = get_model().encode(
        texts, batch_size=batch_size, normalize_embeddings=True, show_progress_bar=False, convert_to_numpy=True
    )
    return vecs.astype(np.float32)


def embed(texts: list[str], batch_size: int = 64) -> np.ndarray:
    """Return an (n, dim) float32 matrix of L2-normalised embeddings."""
    if not texts:
        return np.zeros((0, 384), dtype=np.float32)
    return _worker.submit(_encode, texts, batch_size).result()


def embed_one(text: str) -> np.ndarray:
    return embed([text])[0]


def embed_query(text: str) -> np.ndarray:
    """Embed a user question for searching passages (BGE models expect an instruction in front of the query)."""
    prefix = "Represent this sentence for searching relevant passages: " if "bge" in settings.EMBEDDING_MODEL.lower() else ""
    return embed([prefix + text])[0]


def warm_up() -> None:
    """Load the model in the background so the first question is not slow."""
    try:
        embed_one("warm up")
    except Exception:
        pass
