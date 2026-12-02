import io
import os
from pathlib import Path
import sys
import wave
import numpy as np
import soundfile as sf
import torch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from config import MODELS_CACHE_DIR
from engine import LocalMmsTtsEngine

SAMPLES = {
    "en": ("english-test.wav", "Welcome to MedLens AI. Let us explore your health report."),
    "ta": ("tamil-test.wav", "மெட்லென்ஸ் ஏஐக்கு வரவேற்கிறோம். உங்கள் மருத்துவ அறிக்கையைப் புரிந்துகொள்வோம்."),
    "hi": ("hindi-test.wav", "मेडलेंस एआई में आपका स्वागत है। आइए आपकी चिकित्सा रिपोर्ट को समझें।"),
    "te": ("telugu-test.wav", "మెడ్లెన్స్ ఏఐకి స్వాగతం. మీ వైద్య నివేదికను అర్థం చేసుకుందాం."),
    "ml": ("malayalam-test.wav", "മെഡ്ലെൻസ് എഐയിലേക്ക് സ്വാഗതം. നിങ്ങളുടെ മെഡിക്കൽ റിപ്പോർട്ട് മനസ്സിലാക്കാം."),
}


def dir_size_mb(p: Path) -> float:
    total = 0
    for f in p.rglob("*"):
        if f.is_file():
            total += f.stat().st_size
    return round(total / (1024 * 1024), 2)


def main() -> None:
    out_dir = Path(__file__).resolve().parent / "output"
    out_dir.mkdir(parents=True, exist_ok=True)
    engine = LocalMmsTtsEngine()
    print(f"ENGINE_DEVICE: {engine.device} | CUDA_AVAILABLE: {torch.cuda.is_available()}")

    for lang, (filename, text) in SAMPLES.items():
        wav_bytes, meta = engine.synthesize_wav(text, lang, speaking_rate=1.0)
        out_path = out_dir / filename
        out_path.write_bytes(wav_bytes)

        # Verify WAV structure + non-silent waveform
        with wave.open(io.BytesIO(wav_bytes), "rb") as wf:
            channels = wf.getnchannels()
            sampwidth = wf.getsampwidth()
            framerate = wf.getframerate()
            frames = wf.getnframes()

        data, sr = sf.read(io.BytesIO(wav_bytes), dtype="float32")
        rms = float(np.sqrt(np.mean(np.square(data))))
        peak = float(np.max(np.abs(data)))

        assert frames > 0 and sr == framerate, f"Invalid WAV frames for {lang}"
        assert rms > 0.005 and peak > 0.05, f"Silent audio detected for {lang}: rms={rms}"

        print(
            f"VERIFIED {lang} -> {filename} | bytes={len(wav_bytes)} | ch={channels} | "
            f"sr={framerate}Hz | dur={meta['duration_sec']}s | rms={rms:.4f} | peak={peak:.4f} | "
            f"latency={meta['latency_ms']}ms | model={meta['model']}"
        )

    if torch.cuda.is_available():
        vram_mb = round(torch.cuda.max_memory_allocated() / (1024 * 1024), 2)
        print(f"PEAK_CUDA_VRAM_MB: {vram_mb}")
    print(f"MODELS_CACHE_SIZE_MB: {dir_size_mb(MODELS_CACHE_DIR)}")


if __name__ == "__main__":
    main()
