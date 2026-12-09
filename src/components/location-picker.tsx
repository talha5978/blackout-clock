import { useId, useState } from "react";
import { Loader2, MapPin, Navigation, Search, X } from "lucide-react";
import { searchLocationsFn } from "~/server/household.functions";
import type { LocationMatch } from "~/lib/weather";
import { cn } from "~/lib/utils";

export interface SelectedLocation {
	label: string | null;
	latitude: number | null;
	longitude: number | null;
}

interface Props {
	value: SelectedLocation;
	onChange: (next: SelectedLocation) => void;
	label?: string;
	helperText?: string;
	className?: string;
}

export function LocationPicker({
	value,
	onChange,
	label = "Location (for live weather)",
	helperText = "Optional. Used to fetch current outdoor temperature for this home.",
	className,
}: Props) {
	const inputId = useId();
	const [query, setQuery] = useState("");
	const [results, setResults] = useState<LocationMatch[]>([]);
	const [searching, setSearching] = useState(false);
	const [locating, setLocating] = useState(false);
	const [errorMsg, setErrorMsg] = useState<string | null>(null);
	const [hasSearched, setHasSearched] = useState(false);

	const hasLocation = value.latitude != null && value.longitude != null;

	async function handleSearch() {
		const trimmed = query.trim();
		if (trimmed.length < 2) {
			setErrorMsg("Enter at least 2 characters to search a city or town.");
			return;
		}
		setErrorMsg(null);
		setSearching(true);
		setHasSearched(true);
		try {
			const res = await searchLocationsFn({ data: { query: trimmed } });
			setResults(res.locations ?? []);
		} catch {
			setErrorMsg("Could not search locations. Check your connection and try again.");
			setResults([]);
		} finally {
			setSearching(false);
		}
	}

	function handleGeolocate() {
		if (typeof navigator === "undefined" || !navigator.geolocation) {
			setErrorMsg("Browser location is unavailable here. Search a city instead.");
			return;
		}
		setErrorMsg(null);
		setLocating(true);
		navigator.geolocation.getCurrentPosition(
			(pos) => {
				const lat = Math.round(pos.coords.latitude * 10000) / 10000;
				const lng = Math.round(pos.coords.longitude * 10000) / 10000;
				onChange({
					label: `Current location (${lat.toFixed(2)}°, ${lng.toFixed(2)}°)`,
					latitude: lat,
					longitude: lng,
				});
				setResults([]);
				setQuery("");
				setHasSearched(false);
				setLocating(false);
			},
			(err) => {
				setLocating(false);
				if (err.code === err.PERMISSION_DENIED) {
					setErrorMsg("Location permission was denied. Search your city below instead.");
				} else {
					setErrorMsg("Unable to read device location. Search your city below instead.");
				}
			},
			{ enableHighAccuracy: false, timeout: 8000, maximumAge: 300000 },
		);
	}

	function selectMatch(match: LocationMatch) {
		onChange({
			label: match.label,
			latitude: match.latitude,
			longitude: match.longitude,
		});
		setResults([]);
		setQuery("");
		setHasSearched(false);
		setErrorMsg(null);
	}

	function clearLocation() {
		onChange({ label: null, latitude: null, longitude: null });
		setResults([]);
		setHasSearched(false);
		setErrorMsg(null);
	}

	return (
		<div className={cn("space-y-2", className)}>
			<div className="flex items-center justify-between gap-2">
				<label htmlFor={inputId} className="text-sm font-medium">
					{label}
				</label>
				<button
					type="button"
					onClick={handleGeolocate}
					disabled={locating}
					className="inline-flex items-center gap-1.5 text-xs font-medium text-telemetry hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded px-1 py-0.5 disabled:opacity-50"
				>
					{locating ? (
						<Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
					) : (
						<Navigation className="h-3.5 w-3.5" aria-hidden="true" />
					)}
					{locating ? "Detecting…" : "Use my location"}
				</button>
			</div>

			{hasLocation ? (
				<div className="flex items-center justify-between gap-2 rounded-md border bg-muted/40 px-3 py-2 text-sm">
					<div className="flex items-center gap-2 min-w-0">
						<MapPin className="h-4 w-4 text-telemetry shrink-0" aria-hidden="true" />
						<span className="truncate font-medium">
							{value.label || `${value.latitude?.toFixed(2)}°, ${value.longitude?.toFixed(2)}°`}
						</span>
						<span className="text-xs text-muted-foreground tabular-nums shrink-0 hidden sm:inline">
							({value.latitude?.toFixed(2)}, {value.longitude?.toFixed(2)})
						</span>
					</div>
					<button
						type="button"
						onClick={clearLocation}
						aria-label="Clear selected location"
						className="inline-flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground hover:text-foreground hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring shrink-0"
					>
						<X className="h-4 w-4" aria-hidden="true" />
					</button>
				</div>
			) : (
				<div className="flex gap-2">
					<input
						id={inputId}
						type="text"
						value={query}
						onChange={(e) => setQuery(e.target.value)}
						onKeyDown={(e) => {
							if (e.key === "Enter") {
								e.preventDefault();
								handleSearch();
							}
						}}
						placeholder="Search city (e.g. Montreal, Minneapolis)"
						className="flex h-10 w-full min-w-0 rounded-md border border-input bg-background px-3 py-2 text-base sm:text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
					/>
					<button
						type="button"
						onClick={handleSearch}
						disabled={searching}
						aria-label="Search city"
						className="inline-flex h-10 px-3 items-center justify-center gap-1.5 rounded-md border border-input bg-background text-sm font-medium hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50 shrink-0"
					>
						{searching ? (
							<Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
						) : (
							<Search className="h-4 w-4" aria-hidden="true" />
						)}
						<span className="hidden sm:inline">Find</span>
					</button>
				</div>
			)}

			{errorMsg && (
				<p className="text-xs text-destructive" role="alert">
					{errorMsg}
				</p>
			)}

			{results.length > 0 && (
				<ul
					className="rounded-md border bg-card divide-y overflow-hidden"
					aria-label="Matching locations"
				>
					{results.map((match) => (
						<li key={match.id}>
							<button
								type="button"
								onClick={() => selectMatch(match)}
								className="w-full px-3 py-2 text-left text-sm hover:bg-accent focus-visible:outline-none focus-visible:bg-accent flex items-center justify-between gap-2"
							>
								<span className="truncate">{match.label}</span>
								<span className="text-xs text-muted-foreground tabular-nums shrink-0">
									{match.latitude.toFixed(2)}°, {match.longitude.toFixed(2)}°
								</span>
							</button>
						</li>
					))}
				</ul>
			)}

			{hasSearched && !searching && results.length === 0 && !errorMsg && !hasLocation && (
				<p className="text-xs text-muted-foreground">No matching cities found. Try another name.</p>
			)}

			{helperText && !hasLocation && !results.length && (
				<p className="text-xs text-muted-foreground">{helperText}</p>
			)}
		</div>
	);
}
