import { useCallback, useEffect, useState } from "react";
import type { SelectedLocation } from "~/components/location-picker";

const STORAGE_KEY = "blackout-clock:searched-location";
const SYNC_EVENT = "blackout-clock:location-updated";

export const EMPTY_LOCATION: SelectedLocation = {
	label: null,
	latitude: null,
	longitude: null,
};

export function readStoredLocation(): SelectedLocation {
	if (typeof window === "undefined") return EMPTY_LOCATION;
	try {
		const raw = window.localStorage.getItem(STORAGE_KEY);
		if (!raw) return EMPTY_LOCATION;
		const parsed = JSON.parse(raw) as Partial<SelectedLocation>;
		if (
			typeof parsed.latitude === "number" &&
			Number.isFinite(parsed.latitude) &&
			typeof parsed.longitude === "number" &&
			Number.isFinite(parsed.longitude)
		) {
			return {
				label: typeof parsed.label === "string" ? parsed.label : null,
				latitude: parsed.latitude,
				longitude: parsed.longitude,
			};
		}
		return EMPTY_LOCATION;
	} catch {
		return EMPTY_LOCATION;
	}
}

export function writeStoredLocation(next: SelectedLocation): void {
	if (typeof window === "undefined") return;
	try {
		if (next.latitude != null && next.longitude != null) {
			window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
		} else {
			window.localStorage.removeItem(STORAGE_KEY);
		}
		window.dispatchEvent(new CustomEvent(SYNC_EVENT, { detail: next }));
	} catch {
		// Ignore storage quota or private-mode errors gracefully
	}
}

/**
 * SSR-safe hook that persists the temporary searched/detected location in localStorage
 * so navigating between /simulate, /dashboard, and /responders never loses it.
 */
export function usePersistedLocation(): [SelectedLocation, (next: SelectedLocation) => void] {
	const [location, setLocationState] = useState<SelectedLocation>(EMPTY_LOCATION);

	useEffect(() => {
		setLocationState(readStoredLocation());

		function handleCustomSync(e: Event) {
			const detail = (e as CustomEvent<SelectedLocation>).detail;
			if (detail) setLocationState(detail);
		}

		function handleStorage(e: StorageEvent) {
			if (e.key === STORAGE_KEY) {
				setLocationState(readStoredLocation());
			}
		}

		window.addEventListener(SYNC_EVENT, handleCustomSync);
		window.addEventListener("storage", handleStorage);
		return () => {
			window.removeEventListener(SYNC_EVENT, handleCustomSync);
			window.removeEventListener("storage", handleStorage);
		};
	}, []);

	const setLocation = useCallback((next: SelectedLocation) => {
		setLocationState(next);
		writeStoredLocation(next);
	}, []);

	return [location, setLocation];
}
