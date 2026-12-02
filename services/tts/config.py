import os
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent
MODELS_CACHE_DIR = Path(os.getenv("LOCAL_TTS_CACHE_DIR", os.getenv("HF_HOME", str(BASE_DIR / "models"))))
MODELS_CACHE_DIR.mkdir(parents=True, exist_ok=True)

_has_container_port = bool(os.getenv("PORT"))
TTS_HOST = os.getenv("LOCAL_TTS_HOST", "0.0.0.0" if _has_container_port else "127.0.0.1")
TTS_PORT = int(os.getenv("PORT", os.getenv("LOCAL_TTS_PORT", "8765")))
TTS_DEVICE_PREF = os.getenv("LOCAL_TTS_DEVICE", "auto").lower()
MAX_CACHED_MODELS = int(os.getenv("LOCAL_TTS_MAX_MODELS", "2"))
TTS_SERVICE_TOKEN = os.getenv("TTS_SERVICE_TOKEN", "").strip()
MAX_TEXT_LENGTH = 2500
