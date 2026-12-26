"""Local Kokoro text-to-speech service for Nexora."""
from functools import lru_cache
from io import BytesIO

import numpy as np
import soundfile as sf
from fastapi import FastAPI, HTTPException, Response
from pydantic import BaseModel, Field

app = FastAPI(title="Nexora Voice")
VOICES = {"pf_dora", "pm_alex", "pm_santa", "af_heart", "am_adam"}


@lru_cache(maxsize=2)
def pipeline(language: str):
    from kokoro import KPipeline
    return KPipeline(lang_code=language)


class SpeechRequest(BaseModel):
    text: str = Field(min_length=1, max_length=4000)
    voice: str = "pf_dora"
    speed: float = Field(default=1.0, ge=0.5, le=2.0)


@app.get("/health")
def health():
    return {"service": "nexora-voice", "ready": True}


@app.post("/speech")
def speech(request: SpeechRequest):
    if request.voice not in VOICES:
        raise HTTPException(status_code=400, detail="Voz indisponível.")
    language = "p" if request.voice.startswith("p") else "a"
    try:
        chunks = [
            audio for _, _, audio in pipeline(language)(
                request.text, voice=request.voice, speed=request.speed
            )
            if audio is not None
        ]
        if not chunks:
            raise ValueError("Empty audio")
        output = BytesIO()
        sf.write(output, np.concatenate(chunks), 24000, format="WAV")
        return Response(output.getvalue(), media_type="audio/wav")
    except Exception as exc:
        raise HTTPException(status_code=503, detail="Não foi possível gerar a voz.") from exc
