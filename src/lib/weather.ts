/**
 * Open-Meteo weather & geocoding helper (no API key required).
 * Used for live outdoor temperatures and optional city/town lookup.
 */

export interface WeatherResult {
	tempC: number;
	apparentTempC?: number;
	windSpeedKmh?: number;
	source: "open-meteo" | "fallback";
	latitude: number;
	longitude: number;
	fetchedAt: string;
}

export interface LocationMatch {
	id: number;
	name: string;
	admin1?: string;
	country: string;
	latitude: number;
	longitude: number;
	label: string;
}

/** Default location used when no coordinates are supplied (Chicago area). */
export const DEFAULT_WEATHER_LOCATION = {
	name: "Chicago, IL",
	latitude: 41.8781,
	longitude: -87.6298,
} as const;

const FALLBACK_TEMP_C = -5;

/**
 * Fetch current outdoor temperature (plus apparent temp & wind) from Open-Meteo.
 * Never throws — falls back to a cold winter default so the simulation
 * always has a number to work with.
 */
export async function fetchOutdoorTempC(
	latitude?: number | null,
	longitude?: number | null,
): Promise<WeatherResult> {
	const lat = latitude ?? DEFAULT_WEATHER_LOCATION.latitude;
	const lng = longitude ?? DEFAULT_WEATHER_LOCATION.longitude;
	const fetchedAt = new Date().toISOString();

	try {
		const url = new URL("https://api.open-meteo.com/v1/forecast");
		url.searchParams.set("latitude", String(lat));
		url.searchParams.set("longitude", String(lng));
		url.searchParams.set("current", "temperature_2m,apparent_temperature,wind_speed_10m");
		url.searchParams.set("temperature_unit", "celsius");
		url.searchParams.set("wind_speed_unit", "kmh");
		url.searchParams.set("timezone", "auto");

		const res = await fetch(url.toString(), {
			headers: { Accept: "application/json" },
			signal: AbortSignal.timeout(5000),
		});

		if (!res.ok) {
			return { tempC: FALLBACK_TEMP_C, source: "fallback", latitude: lat, longitude: lng, fetchedAt };
		}

		const json = (await res.json()) as {
			current?: {
				temperature_2m?: number;
				apparent_temperature?: number;
				wind_speed_10m?: number;
			};
		};

		const temp = json.current?.temperature_2m;
		if (typeof temp !== "number" || Number.isNaN(temp)) {
			return { tempC: FALLBACK_TEMP_C, source: "fallback", latitude: lat, longitude: lng, fetchedAt };
		}

		return {
			tempC: Math.round(temp * 10) / 10,
			apparentTempC:
				typeof json.current?.apparent_temperature === "number"
					? Math.round(json.current.apparent_temperature * 10) / 10
					: undefined,
			windSpeedKmh:
				typeof json.current?.wind_speed_10m === "number"
					? Math.round(json.current.wind_speed_10m)
					: undefined,
			source: "open-meteo",
			latitude: lat,
			longitude: lng,
			fetchedAt,
		};
	} catch {
		return { tempC: FALLBACK_TEMP_C, source: "fallback", latitude: lat, longitude: lng, fetchedAt };
	}
}

/**
 * Search cities/towns using Open-Meteo's free Geocoding API.
 * Returns an empty array on network error or short queries.
 */
export async function searchLocations(query: string): Promise<LocationMatch[]> {
	const trimmed = query.trim();
	if (trimmed.length < 2) return [];

	try {
		const url = new URL("https://geocoding-api.open-meteo.com/v1/search");
		url.searchParams.set("name", trimmed);
		url.searchParams.set("count", "6");
		url.searchParams.set("language", "en");
		url.searchParams.set("format", "json");

		const res = await fetch(url.toString(), {
			headers: { Accept: "application/json" },
			signal: AbortSignal.timeout(5000),
		});

		if (!res.ok) return [];

		const json = (await res.json()) as {
			results?: Array<{
				id: number;
				name: string;
				admin1?: string;
				country?: string;
				latitude: number;
				longitude: number;
			}>;
		};

		return (json.results ?? []).map((item) => {
			const parts = [item.name, item.admin1, item.country].filter(Boolean);
			return {
				id: item.id,
				name: item.name,
				admin1: item.admin1,
				country: item.country ?? "",
				latitude: Math.round(item.latitude * 10000) / 10000,
				longitude: Math.round(item.longitude * 10000) / 10000,
				label: parts.join(", "),
			};
		});
	} catch {
		return [];
	}
}
