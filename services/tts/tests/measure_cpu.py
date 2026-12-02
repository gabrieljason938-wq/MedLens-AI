import ctypes
import ctypes.wintypes
import os
import sys
from pathlib import Path

os.environ["LOCAL_TTS_DEVICE"] = "cpu"
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from engine import LocalMmsTtsEngine


class PMC(ctypes.Structure):
    _fields_ = [
        ("cb", ctypes.wintypes.DWORD),
        ("PageFaultCount", ctypes.wintypes.DWORD),
        ("PeakWorkingSetSize", ctypes.c_size_t),
        ("WorkingSetSize", ctypes.c_size_t),
        ("QuotaPeakPagedPoolUsage", ctypes.c_size_t),
        ("QuotaPagedPoolUsage", ctypes.c_size_t),
        ("QuotaPeakNonPagedPoolUsage", ctypes.c_size_t),
        ("QuotaNonPagedPoolUsage", ctypes.c_size_t),
        ("PagefileUsage", ctypes.c_size_t),
        ("PeakPagefileUsage", ctypes.c_size_t),
    ]


eng = LocalMmsTtsEngine()
wav_en, meta_en = eng.synthesize_wav("Welcome to MedLens AI. Let us explore your health report.", "en")
wav_ta, meta_ta = eng.synthesize_wav("மெட்லென்ஸ் ஏஐக்கு வரவேற்கிறோம். உங்கள் மருத்துவ அறிக்கையைப் புரிந்துகொள்வோம்.", "ta")

pmc = PMC()
pmc.cb = ctypes.sizeof(PMC)
ctypes.windll.psapi.GetProcessMemoryInfo(
    ctypes.windll.kernel32.GetCurrentProcess(), ctypes.byref(pmc), pmc.cb
)
print("CPU_EN:", meta_en, "bytes=", len(wav_en))
print("CPU_TA:", meta_ta, "bytes=", len(wav_ta))
print("PEAK_RAM_MB:", round(pmc.PeakWorkingSetSize / 1048576, 1))
print("CUR_RAM_MB:", round(pmc.WorkingSetSize / 1048576, 1))
