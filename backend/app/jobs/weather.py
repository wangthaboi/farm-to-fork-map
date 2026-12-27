"""Weather for a district, from Open-Meteo. Only the district's own coordinates are sent."""

import time

import httpx

from app.models import District

URL = "https://api.open-meteo.com/v1/forecast"
SOURCE = "Open-Meteo"
KEEP_SECONDS = 1800
# shortcut: kept in this process's memory, so each server process asks once per half hour. Move to a table if you run many.
_kept: dict[int, tuple[float, dict]] = {}


def weather_for(district: District) -> dict | None:
    kept = _kept.get(district.id)
    if kept and time.monotonic() - kept[0] < KEEP_SECONDS:
        return kept[1]
    try:
        reply = httpx.get(URL, timeout=8, params={
            "latitude": district.lat, "longitude": district.lng, "timezone": "Asia/Kolkata", "forecast_days": 5,
            "current": "temperature_2m,weather_code",
            "daily": "weather_code,temperature_2m_max,temperature_2m_min",
        })
        reply.raise_for_status()
        data = reply.json()
        now, days = data["current"], data["daily"]
        result = {
            "at": now["time"], "temperature": now["temperature_2m"], "code": now["weather_code"], "source": SOURCE,
            "days": [
                {"date": d, "code": c, "high": high, "low": low}
                for d, c, high, low in zip(days["time"], days["weather_code"], days["temperature_2m_max"], days["temperature_2m_min"])
            ],
        }
    except (httpx.HTTPError, KeyError, ValueError):
        return kept[1] if kept else None
    _kept[district.id] = (time.monotonic(), result)
    return result
