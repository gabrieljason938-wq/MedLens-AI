from collections import OrderedDict
import io
import threading
import time
import numpy as np
import soundfile as sf
import torch
from transformers import AutoTokenizer, VitsModel

from config import MAX_CACHED_MODELS, MODELS_CACHE_DIR, TTS_DEVICE_PREF
from language_registry import (
    LANGUAGE_REGISTRY,
    normalize_text_for_mms,
    resolve_language,
    split_sentences,
)


def select_device() -> str:
    if TTS_DEVICE_PREF == "cpu":
        return "cpu"
    if TTS_DEVICE_PREF == "cuda" and torch.cuda.is_available():
        return "cuda"
    return "cuda" if torch.cuda.is_available() else "cpu"


class LocalMmsTtsEngine:
    def __init__(self) -> None:
        self.device = select_device()
        self._lock = threading.Lock()
        self._cache: OrderedDict[str, tuple[VitsModel, AutoTokenizer]] = OrderedDict()

    def _get_model(self, model_id: str) -> tuple[VitsModel, AutoTokenizer]:
        with self._lock:
            if model_id in self._cache:
                self._cache.move_to_end(model_id)
                return self._cache[model_id]

            tokenizer = AutoTokenizer.from_pretrained(
                model_id, cache_dir=str(MODELS_CACHE_DIR)
            )
            model = VitsModel.from_pretrained(
                model_id, cache_dir=str(MODELS_CACHE_DIR)
            )
            model.to(self.device)
            model.eval()

            self._cache[model_id] = (model, tokenizer)
            while len(self._cache) > MAX_CACHED_MODELS:
                _, (old_model, _) = self._cache.popitem(last=False)
                del old_model
                if self.device == "cuda":
                    torch.cuda.empty_cache()

            return model, tokenizer

    def preload_language(self, lang_code: str) -> str:
        spec = resolve_language(lang_code)
        if not spec:
            raise ValueError(f"Unsupported language: {lang_code}")
        self._get_model(spec.model_id)
        return spec.model_id

    def synthesize_wav(
        self, text: str, language: str, speaking_rate: float = 1.0
    ) -> tuple[bytes, dict]:
        spec = resolve_language(language)
        if not spec:
            raise ValueError(f"Unsupported language: {language}")

        t0 = time.perf_counter()
        model, tokenizer = self._get_model(spec.model_id)
        sampling_rate = int(model.config.sampling_rate)

        # VitsModel speaking_rate control (length_scale = 1 / speaking_rate)
        clamped_rate = max(0.7, min(1.5, float(speaking_rate)))
        if hasattr(model.config, "speaking_rate"):
            model.config.speaking_rate = clamped_rate

        normalized = normalize_text_for_mms(text, spec.short_code)
        sentences = split_sentences(normalized)
        if not sentences:
            raise ValueError("Empty narration text after normalization.")

        pause_samples = np.zeros(int(sampling_rate * 0.18), dtype=np.float32)
        chunks: list[np.ndarray] = []

        with torch.no_grad():
            for idx, sentence in enumerate(sentences):
                inputs = tokenizer(sentence, return_tensors="pt")
                inputs = {k: v.to(self.device) for k, v in inputs.items()}
                # Fallback guard for empty token sequences
                if inputs["input_ids"].shape[1] == 0:
                    continue
                output = model(**inputs).waveform
                wav = output.squeeze().detach().cpu().numpy().astype(np.float32)
                if wav.size > 0:
                    chunks.append(wav)
                    if idx < len(sentences) - 1:
                        chunks.append(pause_samples)

        if not chunks:
            raise RuntimeError("No audio samples generated for provided text.")

        full_wav = np.concatenate(chunks)
        peak = float(np.max(np.abs(full_wav)))
        if peak > 0:
            full_wav = (full_wav / peak) * 0.89  # Normalize to ~ -1 dBFS

        buf = io.BytesIO()
        sf.write(buf, full_wav, sampling_rate, format="WAV", subtype="PCM_16")
        wav_bytes = buf.getvalue()

        duration_sec = len(full_wav) / float(sampling_rate)
        latency_ms = int((time.perf_counter() - t0) * 1000)

        meta = {
            "model": spec.model_id,
            "locale": spec.locale,
            "device": self.device,
            "sample_rate": sampling_rate,
            "duration_sec": round(duration_sec, 3),
            "latency_ms": latency_ms,
        }
        return wav_bytes, meta

    def status(self) -> dict:
        return {
            "ok": True,
            "engine": "facebook/mms-tts",
            "device": self.device,
            "cuda_available": torch.cuda.is_available(),
            "loaded_models": list(self._cache.keys()),
            "supported_languages": [
                {
                    "code": spec.short_code,
                    "locale": spec.locale,
                    "label": spec.label,
                    "native_label": spec.native_label,
                    "model_id": spec.model_id,
                }
                for spec in LANGUAGE_REGISTRY.values()
            ],
        }
