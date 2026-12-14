"""
FastAPI Slip QR Verifier Backend (OpenCV + pyzbar + SlipOK / EasySlip / Bank API)
Run: uvicorn slip_verifier:app --host 0.0.0.0 --port 8000
"""
import os
import cv2
import numpy as np
import httpx
from fastapi import FastAPI, File, UploadFile, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from pyzbar.pyzbar import decode

app = FastAPI(title="Private Slip QR Verifier - กฤตยะ ปั๋นแก้ว")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

PROVIDER = os.getenv("SLIP_API_PROVIDER", "slipok")  # slipok | easyslip
SLIPOK_URL = os.getenv("SLIPOK_URL", "")
SLIPOK_KEY = os.getenv("SLIPOK_KEY", "")
EASYSLIP_TOKEN = os.getenv("EASYSLIP_TOKEN", "")


class PayloadRequest(BaseModel):
    payload: str


async def forward_to_provider(qr_payload: str) -> dict:
    async with httpx.AsyncClient(timeout=15.0) as client:
        if PROVIDER == "easyslip":
            if not EASYSLIP_TOKEN:
                raise HTTPException(status_code=400, detail="Missing EASYSLIP_TOKEN")
            r = await client.get(
                "https://developer.easyslip.com/api/v1/verify",
                params={"payload": qr_payload},
                headers={"Authorization": f"Bearer {EASYSLIP_TOKEN}"},
            )
            return r.json()
        else:
            if not SLIPOK_URL or not SLIPOK_KEY:
                raise HTTPException(status_code=400, detail="Missing SLIPOK_URL or SLIPOK_KEY")
            r = await client.post(
                SLIPOK_URL,
                headers={"x-authorization": SLIPOK_KEY},
                json={"data": qr_payload, "log": False},
            )
            return r.json()


@app.post("/api/verify-slip")
async def verify_slip_payload(req: PayloadRequest):
    return await forward_to_provider(req.payload)


@app.post("/api/verify-slip-image")
async def verify_slip_image(file: UploadFile = File(...)):
    raw_bytes = await file.read()
    arr = np.frombuffer(raw_bytes, np.uint8)
    img = cv2.imdecode(arr, cv2.IMREAD_COLOR)
    if img is None:
        raise HTTPException(status_code=400, detail="Invalid image file")

    decoded = decode(img)
    if not decoded:
        gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
        decoded = decode(gray)
    if not decoded:
        raise HTTPException(status_code=422, detail="QR code not found in slip image")

    qr_payload = decoded[0].data.decode("utf-8")
    return await forward_to_provider(qr_payload)
