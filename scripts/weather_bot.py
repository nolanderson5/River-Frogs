#!/usr/bin/env python3
"""Riverbank weather bot: Minneapolis weather + snow on the ground -> weather.json.
Free (Open-Meteo, no key). Runs every 15 min from .github/workflows/weather.yml.
The app reads Open-Meteo directly every 10 min and uses this file as a backup."""
import json, time, urllib.request

LAT, LON, PLACE = 44.98, -93.27, "Minneapolis"
BASE = (f"https://api.open-meteo.com/v1/forecast?latitude={LAT}&longitude={LON}"
        "&temperature_unit=fahrenheit&wind_speed_unit=mph&timezone=America%2FChicago")

def get(q):
    with urllib.request.urlopen(BASE + q, timeout=20) as r:
        return json.load(r)

def ground(sd, sf, t, falling):
    inch = (sd or 0) * 39.37
    if inch >= 2: return 2
    if inch >= .3 or falling: return 1
    if (sf or 0) >= .5 and t is not None and t <= 34: return 1
    return 0

def main():
    cur = get("&current=temperature_2m,weather_code,wind_speed_10m,snow_depth"
              "&daily=snowfall_sum&past_days=2&forecast_days=1")
    c = cur["current"]
    code = c.get("weather_code")
    falling = code is not None and (71 <= code <= 77 or code in (85, 86))
    t = c.get("temperature_2m")
    sf = sum(x or 0 for x in (cur.get("daily", {}).get("snowfall_sum") or [])[:3])
    out = {
        "place": PLACE, "lat": LAT, "lon": LON,
        "t": round(t) if t is not None else None,
        "code": code,
        "wind": round(c.get("wind_speed_10m") or 0),
        "snow_depth_m": c.get("snow_depth"),
        "snowfall_2d_cm": round(sf, 2),
        "g": ground(c.get("snow_depth"), sf, t, falling),
        "obs": c.get("time"),
        "ts": int(time.time()),
    }
    with open("weather.json", "w") as f:
        json.dump(out, f, separators=(",", ":"))
    print(out)

if __name__ == "__main__":
    main()
