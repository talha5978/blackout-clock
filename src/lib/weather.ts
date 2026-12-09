/**
 * Open-Meteo weather helper (no API key required).
 * Used when the client does not supply an outdoor temperature.
 */

export interface WeatherResult {
	tempC: number;
	source: "open-meteo" | "fallback";
	latitude: number;
	longitude: number;
}

/** Default location used when the household has no coordinates (Chicago area). */
const FALLBACK_LAT = 41.8781;
const FALLBACK_LNG = -87.6298;
const FALLBACK_TEMP_C = -5;

/**
 * Fetch current outdoor temperature from Open-Meteo.
 * Never throws — falls back to a cold winter default so the simulation
 * always has a number to work with.
 */
export async function fetchOutdoorTempC(
	latitude?: number | null,
	longitude?: number | null,
): Promise<WeatherResult> {
	const lat = latitude ?? FALLBACK_LAT;
	const lng = longitude ?? FALLBACK_LNG;

	try {
		const url = new URL("https://api.open-meteo.com/v1/forecast");
		url.searchParams.set("latitude", String(lat));
		url.searchParams.set("longitude", String(lng));
		url.searchParams.set("current", "temperature_2m");
		url.searchParams.set("temperature_unit", "celsius");
		url.searchParams.set("timezone", "auto");

		const res = await fetch(url.toString(), {
			headers: { Accept: "application/json" },
			signal: AbortSignal.timeout(5000),
		});

		if (!res.ok) {
			return { tempC: FALLBACK_TEMP_C, source: "fallback", latitude: lat, longitude: lng };
		}

		const json = (await res.json()) as {
			current?: { temperature_2m?: number };
		};

		const temp = json.current?.temperature_2m;
		if (typeof temp !== "number" || Number.isNaN(temp)) {
			return { tempC: FALLBACK_TEMP_C, source: "fallback", latitude: lat, longitude: lng };
		}

		return { tempC: temp, source: "open-meteo", latitude: lat, longitude: lng };
	} catch {
		return { tempC: FALLBACK_TEMP_C, source: "fallback", latitude: lat, longitude: lng };
	}
}
