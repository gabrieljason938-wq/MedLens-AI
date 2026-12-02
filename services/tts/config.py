import os
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent
MODELS_CACHE_DIR = Path(os.getenv("LOCAL_TTS_CACHE_DIR", str(BASE_DIR / "models")))
MODELS_CACHE_DIR.mkdir(parents=True, exist_ok=True)

TTS_HOST = os.getenv("LOCAL_TTS_HOST", "127.0.0.1")
TTS_PORT = int(os.getenv("LOCAL_TTS_PORT", "8765"))
TTS_DEVICE_PREF = os.getenv("LOCAL_TTS_DEVICE", "auto").lower()
MAX_CACHED_MODELS = int(os.getenv("LOCAL_TTS_MAX_MODELS", "2"))
MAX_TEXT_LENGTH = 2500
