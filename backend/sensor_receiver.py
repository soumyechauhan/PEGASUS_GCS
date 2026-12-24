
import re
from pymavlink import mavutil

UDP_PORT = 14552


PATTERN = re.compile(
    r"T:\s*(-?\d+(?:\.\d+)?)\s*C"
    r"[\s\S]*?H:\s*(-?\d+(?:\.\d+)?)\s*%"
    r"[\s\S]*?P:\s*(-?\d+(?:\.\d+)?)\s*hPa",
    re.IGNORECASE,
)


def main():
    print(f"Listening for Mission Planner MAVLink on UDP port {UDP_PORT}...")
    connection = mavutil.mavlink_connection(
        f"udpin:0.0.0.0:{UDP_PORT}"
    )

    while True:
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
            print("Unmatched STATUSTEXT:", raw)
            continue

        temperature = float(match.group(1))
        humidity = float(match.group(2))
        pressure = float(match.group(3))

        print(
            f"REAL BME680 | "
            f"Temperature: {temperature:.2f} °C | "
            f"Humidity: {humidity:.2f} % | "
            f"Pressure: {pressure:.2f} hPa"
        )

if __name__ == "__main__":
    main()
