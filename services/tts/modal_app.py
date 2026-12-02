import pathlib
import sys
import modal

# MedLens AI Multilingual Neural TTS — Modal Serverless CPU Deployment
# Serves facebook/mms-tts-{eng,tam,hin,tel,mal} (CC-BY-NC 4.0, non-commercial attribution)
# via the existing FastAPI app in services/tts/app.py.

TTS_DIR = pathlib.Path(__file__).resolve().parent

tts_image = (
    modal.Image.debian_slim(python_version="3.11")
    .apt_install("libsndfile1")
    .pip_install("torch", index_url="https://download.pytorch.org/whl/cpu")
    .pip_install(
        "fastapi==0.115.6",
        "uvicorn[standard]==0.34.0",
        "transformers>=4.46.0,<5.0.0",
        "numpy>=1.26.0,<3.0.0",
        "soundfile>=0.12.1",
        "scipy>=1.11.0",
        "huggingface-hub>=0.25.0",
    )
    .env(
        {
            "LOCAL_TTS_DEVICE": "cpu",
            "LOCAL_TTS_MAX_MODELS": "2",
            "LOCAL_TTS_CACHE_DIR": "/models",
            "HF_HOME": "/models/hf",
            "PYTHONDONTWRITEBYTECODE": "1",
            "PYTHONUNBUFFERED": "1",
        }
    )
    .add_local_file(str(TTS_DIR / "config.py"), "/root/config.py")
    .add_local_file(str(TTS_DIR / "language_registry.py"), "/root/language_registry.py")
    .add_local_file(str(TTS_DIR / "engine.py"), "/root/engine.py")
    .add_local_file(str(TTS_DIR / "app.py"), "/root/app.py")
)

models_volume = modal.Volume.from_name(
    "medlens-ai-mms-tts-models",
    create_if_missing=True,
)
tts_secret = modal.Secret.from_name("medlens-tts-secret")

app = modal.App("medlens-ai-tts")


@app.function(
    image=tts_image,
    cpu=2.0,
    memory=4096,
    min_containers=0,
    max_containers=2,
    scaledown_window=60,
    timeout=120,
    volumes={"/models": models_volume},
    secrets=[tts_secret],
)
@modal.concurrent(max_inputs=4)
@modal.asgi_app()
def fastapi_asgi():
    if "/root" not in sys.path:
        sys.path.insert(0, "/root")
    from app import app as tts_fastapi_app

    return tts_fastapi_app
