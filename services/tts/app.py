import hmac
from fastapi import FastAPI, Header, HTTPException, Response
from pydantic import BaseModel, Field
import uvicorn

from config import MAX_TEXT_LENGTH, TTS_HOST, TTS_PORT, TTS_SERVICE_TOKEN
from engine import LocalMmsTtsEngine
from language_registry import LANGUAGE_REGISTRY, resolve_language

app = FastAPI(title="MedLens AI Multilingual Neural TTS Service", version="1.1.0")
engine = LocalMmsTtsEngine()


class SynthesizeRequest(BaseModel):
    text: str = Field(..., min_length=1, max_length=MAX_TEXT_LENGTH)
    language: str = Field(..., min_length=2, max_length=16)
    speaking_rate: float = Field(default=1.0, ge=0.5, le=2.0)


def verify_bearer_token(authorization: str | None) -> None:
    if not TTS_SERVICE_TOKEN:
        return
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Missing bearer token.")
    provided = authorization[7:].strip()
    if not hmac.compare_digest(provided, TTS_SERVICE_TOKEN):
        raise HTTPException(status_code=403, detail="Invalid bearer token.")


@app.get("/health")
def health():
    info = engine.status()
    info["auth_required"] = bool(TTS_SERVICE_TOKEN)
    return info


@app.get("/voices")
def voices(authorization: str | None = Header(default=None)):
    verify_bearer_token(authorization)
    return {
        "engine": "facebook/mms-tts",
        "voices": [
            {
                "code": s.short_code,
                "locale": s.locale,
                "label": s.label,
                "native_label": s.native_label,
                "model_id": s.model_id,
            }
            for s in LANGUAGE_REGISTRY.values()
        ],
    }


@app.post("/synthesize")
def synthesize(req: SynthesizeRequest, authorization: str | None = Header(default=None)):
    verify_bearer_token(authorization)
    spec = resolve_language(req.language)
    if not spec:
        raise HTTPException(status_code=400, detail="Unsupported language.")

    try:
        wav_bytes, meta = engine.synthesize_wav(
            text=req.text,
            language=spec.short_code,
            speaking_rate=req.speaking_rate,
        )
    except ValueError as ve:
        raise HTTPException(status_code=400, detail=str(ve))
    except Exception:
        # Never log raw medical narration text
        raise HTTPException(status_code=500, detail="Speech synthesis failed.")

    return Response(
        content=wav_bytes,
        media_type="audio/wav",
        headers={
            "Cache-Control": "no-store",
            "X-TTS-Model": meta["model"],
            "X-TTS-Locale": meta["locale"],
            "X-TTS-Device": meta["device"],
            "X-TTS-Duration-Sec": str(meta["duration_sec"]),
            "X-TTS-Latency-Ms": str(meta["latency_ms"]),
        },
    )


if __name__ == "__main__":
    uvicorn.run(app, host=TTS_HOST, port=TTS_PORT, log_level="warning")
