import os
import sys
import threading
from datetime import datetime, timezone
from pathlib import Path

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from mars_clock import earth_to_curiosity_time

router = APIRouter(prefix="/api/mars", tags=["Mars predictions"])

PROJECT_ROOT = os.environ.get("REMS_MARS_PROJECT")

if not PROJECT_ROOT:
    raise RuntimeError("REMS_MARS_PROJECT environment variable is not set.")

PROJECT_DIR = Path(PROJECT_ROOT).expanduser().resolve()
SCRIPTS_DIR = PROJECT_DIR / "scripts"

if not (SCRIPTS_DIR / "predict_mars_atmosphere_public.py").is_file():
    raise FileNotFoundError(
        f"Mars prediction script not found under {SCRIPTS_DIR}"
    )

sys.path.insert(0, str(SCRIPTS_DIR))

import predict_mars_atmosphere_public as mars  # noqa: E402

_model_lock = threading.Lock()
_models = None
_solar_table = None
_load_error = None


class MarsPredictionRequest(BaseModel):
    sol: int = Field(ge=0)
    lmst: str = Field(min_length=4, max_length=20)


class EarthTimeRequest(BaseModel):
    timestamp: str = Field(
        min_length=10,
        description="Timezone-aware ISO-8601 Earth timestamp",
    )


def get_models():
    global _models, _solar_table, _load_error

    if _models is not None:
        return _models

    with _model_lock:
        if _models is not None:
            return _models

        try:
            print("Loading pretrained Mars atmospheric models...")

            solar_table = mars.load_solar_longitude_table()
            temperature = mars.load_temperature_model()
            pressure = mars.load_pressure_model()
            pressure_change = mars.load_pressure_change_model()
            humidity = mars.load_humidity_model()

            _solar_table = solar_table
            _models = (
                temperature,
                pressure,
                pressure_change,
                humidity,
            )
            _load_error = None

            print("All Mars atmospheric models loaded successfully.")
            return _models

        except Exception as exc:
            _load_error = str(exc)
            print("Mars model loading failed:", repr(exc))
            raise


def parse_earth_timestamp(value):
    try:
        normalized = value.strip().replace("Z", "+00:00")
        timestamp = datetime.fromisoformat(normalized)

        if timestamp.tzinfo is None:
            raise ValueError(
                "Timestamp must include a timezone, for example "
                "2027-02-01T06:30:00Z."
            )

        return timestamp.astimezone(timezone.utc)

    except (TypeError, ValueError) as exc:
        raise ValueError(
            "Invalid Earth timestamp. Use timezone-aware ISO-8601, "
            "for example 2027-02-01T06:30:00Z."
        ) from exc


def run_prediction(sol, lmst, clock=None):
    models = get_models()
    temperature, pressure, pressure_change, humidity = models

    lmst_seconds = mars.parse_lmst(lmst)

    # Keep the existing REMS feature-generation pipeline unchanged.
    model_solar_longitude = mars.get_solar_longitude(
        sol,
        _solar_table,
    )

    base_input = mars.generate_features(
        sol,
        lmst_seconds,
        model_solar_longitude,
    )

    result = mars.predict(
        base_input,
        temperature,
        pressure,
        pressure_change,
        humidity,
    )

    table_min_sol = int(_solar_table["sol"].min())
    table_max_sol = int(_solar_table["sol"].max())

    pressure_pa = result["predicted_pressure"]
    pressure_change_pa = result["predicted_pressure_change_60min"]
    future_pressure_pa = result["predicted_future_pressure_60min"]

    response = {
        "source": "NASA MSL REMS pretrained models",
        "sol": sol,
        "lmst": lmst,
        "lmst_seconds": lmst_seconds,
        "solar_longitude_deg": model_solar_longitude,
        "model_solar_longitude_deg": model_solar_longitude,
        "solar_longitude_extrapolated": not (
            table_min_sol <= sol <= table_max_sol
        ),
        "solar_table_sol_range": {
            "min": table_min_sol,
            "max": table_max_sol,
        },
        "predictions": {
            "temperature_k": result["predicted_temperature"],
            "temperature_c": result["predicted_temperature"] - 273.15,
            "pressure_pa": pressure_pa,
            "pressure_hpa": pressure_pa / 100.0,
            "relative_humidity_pct": result["predicted_humidity"],
            "pressure_change_60min_pa": pressure_change_pa,
            "future_pressure_60min_pa": future_pressure_pa,
            "future_pressure_60min_hpa": future_pressure_pa / 100.0,
        },
        "notes": [
            "Predictions use the existing pretrained REMS models.",
            "BME680 Earth measurements are not model inputs.",
            "The model solar longitude is taken from the REMS workbook.",
        ],
    }

    if clock is not None:
        response["earth_time"] = clock["earth_utc"]
        response["mars_clock"] = clock
        response["astronomical_solar_longitude_deg"] = (
            clock["solar_longitude_deg"]
        )
        response["season"] = clock["season"]
        response["notes"].append(
            "Astronomical solar longitude is calculated by the Mars24 "
            "clock; model solar longitude is independently obtained from "
            "the REMS workbook."
        )

    return response


@router.get("/health")
def mars_health():
    return {
        "service": "PEGASUS Mars atmospheric prediction",
        "status": "ready" if _models is not None else "not_loaded",
        "models_loaded": _models is not None,
        "load_error": _load_error,
        "project_dir": str(PROJECT_DIR),
    }


@router.get("/clock")
def mars_clock_now():
    timestamp = datetime.now(timezone.utc)
    return earth_to_curiosity_time(timestamp)


@router.get("/predict-now")
def predict_mars_now():
    timestamp = datetime.now(timezone.utc)
    clock = earth_to_curiosity_time(timestamp)

    try:
        return run_prediction(
            clock["curiosity_sol"],
            clock["lmst"],
            clock,
        )
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc))
    except Exception as exc:
        raise HTTPException(
            status_code=503,
            detail=f"Mars prediction unavailable: {exc}",
        )


@router.post("/predict-earth-time")
def predict_mars_for_earth_time(request: EarthTimeRequest):
    try:
        timestamp = parse_earth_timestamp(request.timestamp)
        clock = earth_to_curiosity_time(timestamp)

        return run_prediction(
            clock["curiosity_sol"],
            clock["lmst"],
            clock,
        )

    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc))
    except Exception as exc:
        raise HTTPException(
            status_code=503,
            detail=f"Mars prediction unavailable: {exc}",
        )


@router.post("/predict")
def predict_mars(request: MarsPredictionRequest):
    try:
        return run_prediction(request.sol, request.lmst)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc))
    except Exception as exc:
        raise HTTPException(
            status_code=503,
            detail=f"Mars prediction unavailable: {exc}",
        )
