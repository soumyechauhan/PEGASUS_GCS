
import asyncio
import json
import re
import threading
import time

from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from pymavlink import mavutil
from fastapi.middleware.cors import CORSMiddleware
from mars_service import router as mars_router

app = FastAPI(title="PEGASUS BME680 Bridge")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://127.0.0.1:8000",
        "http://localhost:8000",
    ],
    allow_credentials=False,
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
)

app.include_router(mars_router)

UDP_PORT = 14552

PATTERN = re.compile(
    r"T:\s*(-?\d+(?:\.\d+)?)\s*C"
    r"[\s\S]*?H:\s*(-?\d+(?:\.\d+)?)\s*%"
    r"[\s\S]*?P:\s*(-?\d+(?:\.\d+)?)\s*hPa",
    re.IGNORECASE,
)

clients = set()
latest_reading = None
event_loop = None


async def broadcast(packet):
    disconnected = set()

    for client in list(clients):
        try:
            await client.send_json(packet)
        except Exception:
            disconnected.add(client)

    for client in disconnected:
        clients.discard(client)


def receive_mavlink():
    global latest_reading

    print(f"Listening for MAVLink UDP on port {UDP_PORT}...")

    connection = mavutil.mavlink_connection(
        f"udpin:0.0.0.0:{UDP_PORT}"
    )

    while True:
        try:
            message = connection.recv_match(
                type="STATUSTEXT",
                blocking=True
            )

            if message is None:
                continue

            raw = message.text

            if isinstance(raw, bytes):
                raw = raw.decode("utf-8", errors="replace")

            raw = raw.split("\x00")[0].strip()

            match = PATTERN.search(raw)

            if not match:
                continue

            packet = {
                "type": "environment",
                "timestamp": int(time.time() * 1000),
                "source": "REAL",
                "tempC": float(match.group(1)),
                "humidityPct": float(match.group(2)),
                "pressureHpa": float(match.group(3)),
            }

            latest_reading = packet

            print(
                f"REAL BME680 | "
                f"T={packet['tempC']:.2f} Â°C | "
                f"H={packet['humidityPct']:.2f}% | "
                f"P={packet['pressureHpa']:.2f} hPa"
            )

            if event_loop is not None:
                asyncio.run_coroutine_threadsafe(
                    broadcast(packet),
                    event_loop
                )

        except Exception as error:
            print("MAVLink receiver error:", error)
            time.sleep(1)


@app.on_event("startup")
async def startup():
    global event_loop

    event_loop = asyncio.get_running_loop()

    thread = threading.Thread(
        target=receive_mavlink,
        daemon=True
    )
    thread.start()


@app.websocket("/ws/sensors")
async def sensor_websocket(websocket: WebSocket):
    await websocket.accept()
    clients.add(websocket)

    print("PEGASUS frontend connected")

    try:
        if latest_reading is not None:
            await websocket.send_json(latest_reading)

        while True:
            # Keep the connection alive.
            await websocket.receive_text()

    except WebSocketDisconnect:
        pass
    finally:
        clients.discard(websocket)
        print("PEGASUS frontend disconnected")

