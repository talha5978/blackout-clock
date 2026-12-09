import { useEffect, useRef } from "react";
import type L from "leaflet";
import type { ResponderHousehold } from "~/services/household.service.server";
import { DEFAULT_WEATHER_LOCATION } from "~/lib/weather";
import { cn } from "~/lib/utils";

const RISK_HEX: Record<string, string> = {
	critical: "#dc2626",
	high: "#ea580c",
	moderate: "#d97706",
	low: "#059669",
};

interface Props {
	households: ResponderHousehold[];
	selectedId: string | null;
	onSelect: (id: string) => void;
	center?: { latitude: number | null; longitude: number | null };
	className?: string;
}

export function ResponderMap({ households, selectedId, onSelect, center, className }: Props) {
	const containerRef = useRef<HTMLDivElement | null>(null);
	const mapRef = useRef<L.Map | null>(null);
	const layerRef = useRef<L.LayerGroup | null>(null);
	const leafletRef = useRef<typeof L | null>(null);
	const onSelectRef = useRef(onSelect);
	onSelectRef.current = onSelect;

	const mappable = households.filter(
		(h) => typeof h.latitude === "number" && typeof h.longitude === "number",
	);

	// Initialize Leaflet strictly on the client
	useEffect(() => {
		let cancelled = false;

		async function init() {
			if (!containerRef.current || mapRef.current) return;
			const leafletMod = await import("leaflet");
			await import("leaflet/dist/leaflet.css");
			if (cancelled || !containerRef.current) return;

			const Leaflet = leafletMod.default;
			leafletRef.current = Leaflet;

			const initialLat = center?.latitude ?? DEFAULT_WEATHER_LOCATION.latitude;
			const initialLng = center?.longitude ?? DEFAULT_WEATHER_LOCATION.longitude;

			const map = Leaflet.map(containerRef.current, {
				center: [initialLat, initialLng],
				zoom: 12,
				zoomControl: true,
			});

			Leaflet.tileLayer(
				`https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png?key=${import.meta.env.VITE_CARTO_BASEMAP_API_KEY}`,
				{
					attribution: "&copy; OpenStreetMap contributors &copy; CARTO",
					maxZoom: 19,
				},
			).addTo(map);

			const group = Leaflet.layerGroup().addTo(map);
			mapRef.current = map;
			layerRef.current = group;
		}

		init();

		return () => {
			cancelled = true;
			if (mapRef.current) {
				mapRef.current.remove();
				mapRef.current = null;
				layerRef.current = null;
			}
		};
	}, []);

	// Sync markers whenever households or selection changes
	useEffect(() => {
		const map = mapRef.current;
		const group = layerRef.current;
		const Leaflet = leafletRef.current;
		if (!map || !group || !Leaflet) return;

		group.clearLayers();

		const bounds: L.LatLngTuple[] = [];
		for (const h of mappable) {
			const lat = h.latitude as number;
			const lng = h.longitude as number;
			bounds.push([lat, lng]);

			const isSelected = h.id === selectedId;
			const riskColor = RISK_HEX[h.last_risk_level ?? ""] ?? "#475569";
			const resolved = h.dispatch?.status === "contacted" || h.dispatch?.status === "evacuated";

			const marker = Leaflet.circleMarker([lat, lng], {
				radius: isSelected ? 11 : 7.5,
				color: isSelected ? "#0f172a" : "#ffffff",
				weight: isSelected ? 3 : 2,
				fillColor: riskColor,
				fillOpacity: resolved ? 0.45 : 0.92,
			});

			const hrs =
				h.last_hours_to_danger != null
					? Number(h.last_hours_to_danger) >= 999
						? "Safe"
						: `${Number(h.last_hours_to_danger).toFixed(1)} h`
					: "No sim";

			marker.bindTooltip(
				`<div style="font-size:12px;line-height:1.35"><strong>${h.label || "Household"}</strong><br/>${hrs} to danger · ${h.occupants} ppl${h.vulnerable_count > 0 ? ` (${h.vulnerable_count} vuln.)` : ""}</div>`,
				{ direction: "top", offset: [0, -6] },
			);

			marker.on("click", () => {
				onSelectRef.current(h.id);
			});

			marker.addTo(group);
			if (isSelected) {
				marker.bringToFront();
			}
		}

		if (selectedId) {
			const sel = mappable.find((h) => h.id === selectedId);
			if (sel && sel.latitude != null && sel.longitude != null) {
				map.panTo([sel.latitude, sel.longitude], { animate: true });
			}
		} else if (bounds.length > 1) {
			map.fitBounds(bounds, { padding: [36, 36], maxZoom: 13 });
		} else if (bounds.length === 1) {
			map.setView(bounds[0], 13);
		} else if (center?.latitude != null && center?.longitude != null) {
			map.setView([center.latitude, center.longitude], 12);
		}
	}, [households, selectedId, center?.latitude, center?.longitude, mappable.length]);

	return (
		<div className={cn("relative rounded-xl border bg-card overflow-hidden", className)}>
			<div
				ref={containerRef}
				className="w-full h-[320px] sm:h-[380px] z-0"
				aria-label="Community household thermal urgency map"
			/>

			{/* Legend overlay */}
			<div className="absolute bottom-3 left-3 z-[400] rounded-lg border bg-card/95 backdrop-blur px-3 py-2 text-[11px] flex flex-wrap items-center gap-x-3 gap-y-1 shadow-xs">
				<span className="inline-flex items-center gap-1.5">
					<span className="h-2.5 w-2.5 rounded-full bg-red-600" aria-hidden="true" />
					Critical
				</span>
				<span className="inline-flex items-center gap-1.5">
					<span className="h-2.5 w-2.5 rounded-full bg-orange-600" aria-hidden="true" />
					High
				</span>
				<span className="inline-flex items-center gap-1.5">
					<span className="h-2.5 w-2.5 rounded-full bg-amber-600" aria-hidden="true" />
					Moderate
				</span>
				<span className="inline-flex items-center gap-1.5">
					<span className="h-2.5 w-2.5 rounded-full bg-emerald-600" aria-hidden="true" />
					Low
				</span>
				<span className="text-muted-foreground border-l pl-2.5 tabular-nums">
					{mappable.length} mapped
				</span>
			</div>

			{mappable.length === 0 && (
				<div className="absolute top-3 left-3 right-3 sm:right-auto z-[400] rounded-lg border bg-card/95 backdrop-blur px-3 py-2 text-xs text-muted-foreground shadow-xs">
					No monitored homes have coordinates yet. Seed sample homes or add a city to a home.
				</div>
			)}
		</div>
	);
}
