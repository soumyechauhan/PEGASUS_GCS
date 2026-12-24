from datetime import datetime, timezone
import math

# Curiosity / MSL planned landing-site reference
CURIOSITY_LONGITUDE_EAST_DEG = 137.42

# Curiosity landed on 6 August 2012 UTC.
# Sol 0 is the local Martian solar day containing touchdown.
CURIOSITY_LANDING_UTC = datetime(
    2012, 8, 6, 5, 17, 57, tzinfo=timezone.utc
)

# TT - UTC since the 2017-01-01 leap-second update.
# No additional leap second had been announced through 2026-12-24.
CURRENT_TT_MINUS_UTC_SECONDS = 69.184

# NASA Mars24 perturber coefficients.
PERTURBERS = (
    (0.0071, 2.2353, 49.409),
    (0.0057, 2.7543, 168.173),
    (0.0039, 1.1177, 191.837),
    (0.0037, 15.7866, 21.736),
    (0.0021, 2.1354, 15.704),
    (0.0020, 2.4694, 95.528),
    (0.0018, 32.8493, 49.095),
)


def _mars_parameters(earth_utc, tt_minus_utc_seconds):
    if earth_utc.tzinfo is None:
        raise ValueError("Earth timestamp must include a timezone.")

    earth_utc = earth_utc.astimezone(timezone.utc)

    unix_seconds = earth_utc.timestamp()
    jd_ut = 2440587.5 + unix_seconds / 86400.0
    jd_tt = jd_ut + tt_minus_utc_seconds / 86400.0

    # Days since J2000, in Terrestrial Time.
    delta = jd_tt - 2451545.0

    mean_anomaly = (19.3870 + 0.52402075 * delta) % 360.0
    fictitious_mean_sun = 270.3863 + 0.52403840 * delta

    pbs = sum(
        amplitude * math.cos(
            math.radians(
                (0.985626 * delta / period) + phase
            )
        )
        for amplitude, period, phase in PERTURBERS
    )

    m = math.radians(mean_anomaly)

    equation_of_center = (
        (10.691 + 3.0e-7 * delta) * math.sin(m)
        + 0.623 * math.sin(2.0 * m)
        + 0.050 * math.sin(3.0 * m)
        + 0.005 * math.sin(4.0 * m)
        + 0.0005 * math.sin(5.0 * m)
        + pbs
    )

    solar_longitude = (
        fictitious_mean_sun + equation_of_center
    ) % 360.0

    ls = math.radians(solar_longitude)

    equation_of_time_deg = (
        2.861 * math.sin(2.0 * ls)
        - 0.071 * math.sin(4.0 * ls)
        + 0.002 * math.sin(6.0 * ls)
        - equation_of_center
    )

    # NASA Mars24 Mars Sol Date / mean solar time.
    mars_sol_date = (
        (jd_tt - 2451549.5) / 1.0274912517
        + 44796.0
        - 0.0009626
    )

    mtc_hours = (mars_sol_date * 24.0) % 24.0

    return {
        "jd_ut": jd_ut,
        "jd_tt": jd_tt,
        "mars_sol_date": mars_sol_date,
        "mtc_hours": mtc_hours,
        "solar_longitude_deg": solar_longitude,
        "equation_of_time_hours": equation_of_time_deg / 15.0,
    }


def _season_from_ls(ls):
    if 0.0 <= ls < 90.0:
        return "Northern spring"
    if 90.0 <= ls < 180.0:
        return "Northern summer"
    if 180.0 <= ls < 270.0:
        return "Northern autumn"
    return "Northern winter"


def earth_to_curiosity_time(earth_utc):
    if earth_utc.tzinfo is None:
        raise ValueError(
            "Timestamp must include a timezone, for example "
            "2027-02-01T12:00:00Z."
        )

    earth_utc = earth_utc.astimezone(timezone.utc)

    current = _mars_parameters(
        earth_utc,
        CURRENT_TT_MINUS_UTC_SECONDS,
    )

    landing = _mars_parameters(
        CURIOSITY_LANDING_UTC,
        CURRENT_TT_MINUS_UTC_SECONDS,
    )

    longitude = CURIOSITY_LONGITUDE_EAST_DEG

    # East-positive longitude adds local time relative to Mars prime meridian.
    lmst_hours = (
        current["mtc_hours"] + longitude / 15.0
    ) % 24.0

    # Local Mars day number at the planned landing longitude.
    current_local_day = math.floor(
        current["mars_sol_date"] + longitude / 360.0
    )
    landing_local_day = math.floor(
        landing["mars_sol_date"] + longitude / 360.0
    )

    mission_sol = current_local_day - landing_local_day

    total_seconds = round(lmst_hours * 3600.0) % 86400
    hours, remainder = divmod(total_seconds, 3600)
    minutes, seconds = divmod(remainder, 60)

    return {
        "earth_utc": earth_utc.isoformat().replace("+00:00", "Z"),
        "mars_sol_date": current["mars_sol_date"],
        "curiosity_sol": mission_sol,
        "lmst": f"{hours:02d}:{minutes:02d}:{seconds:02d}",
        "lmst_hours": lmst_hours,
        "solar_longitude_deg": current["solar_longitude_deg"],
        "season": _season_from_ls(
            current["solar_longitude_deg"]
        ),
        "reference_longitude_east_deg": longitude,
        "clock_reference": "Curiosity MSL planned landing site",
        "tt_minus_utc_seconds": CURRENT_TT_MINUS_UTC_SECONDS,
    }


def mars24_reference_example():
    # NASA Mars24 worked example:
    # 2000-01-06 00:00:00 UTC, TT-UTC = 64.184 seconds.
    reference = datetime(
        2000, 1, 6, 0, 0, 0, tzinfo=timezone.utc
    )

    result = _mars_parameters(reference, 64.184)

    return {
        "mars_sol_date": result["mars_sol_date"],
        "mtc_hours": result["mtc_hours"],
        "solar_longitude_deg": result["solar_longitude_deg"],
    }
