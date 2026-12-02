---
title: MedLens AI Multilingual TTS
emoji: 🩺
colorFrom: cyan
colorTo: blue
sdk: docker
app_port: 7860
license: cc-by-nc-4.0
short_description: Multilingual medical narration (en-IN, ta-IN, hi-IN, te-IN, ml-IN) via MMS-TTS
---

# MedLens AI Multilingual Neural TTS Service

Private Dockerized FastAPI microservice serving `facebook/mms-tts-{eng,tam,hin,tel,mal}` for MedLens AI.

## Required Space Secret
- `TTS_SERVICE_TOKEN`: Bearer token matching the Cloudflare Worker secret `TTS_SERVICE_TOKEN`.
