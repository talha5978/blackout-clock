import { useId } from "react";
import { CloudSnow, Loader2, RefreshCw, SlidersHorizontal, Wind } from "lucide-react";
import type { WeatherResult } from "~/lib/weather";
import { DEFAULT_WEATHER_LOCATION } from "~/lib/weather";
import { cn } from "~/lib/utils";

export type WeatherMode = "live" | "scenario";

export const SCENARIO_PRESETS = [
	{ label: "Frost", tempC: -5 },
	{ label: "Cold snap", tempC: -15 },
	{ label: "Blizzard", tempC: -25 },
] as const;

interface Props {
	mode: WeatherMode;
	onModeChange: (mode: WeatherMode) => void;
	scenarioTemp: string;
	onScenarioTempChange: (val: string) => void;
	indoorTemp: string;
	onIndoorTempChange: (val: string) => void;
	liveWeather: WeatherResult | null;
	weatherLoading: boolean;
	locationLabel?: string | null;
	onRefreshWeather: () => void;
	/** Optional slot for a compact location picker when no location is attached */
	locationControl?: React.ReactNode;
	className?: string;
}

export function WeatherControls({
	mode,
	onModeChange,
	scenarioTemp,
	onScenarioTempChange,
	indoorTemp,
	onIndoorTempChange,
	liveWeather,
	weatherLoading,
	locationLabel,
	onRefreshWeather,
	locationControl,
	className,
}: Props) {
	const scenarioInputId = useId();
	const indoorInputId = useId();
	const numericScenario = Number(scenarioTemp);

	return (
		<section
			aria-label="Simulation weather conditions"
			className={cn("rounded-xl border bg-card p-4 sm:p-5 space-y-4", className)}
		>
			<div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
				<div>
					<h2 className="text-sm font-semibold">Weather &amp; starting conditions</h2>
					<p className="text-xs text-muted-foreground mt-0.5">
						Use real local weather or stress-test a colder winter storm.
					</p>
				</div>

				{/* Mode segmented toggle */}
				<div
					role="group"
					aria-label="Outdoor temperature source"
					className="inline-flex rounded-lg border bg-muted/50 p-1 self-start sm:self-auto"
				>
					<button
						type="button"
						aria-pressed={mode === "live"}
						onClick={() => onModeChange("live")}
						className={cn(
							"inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
							mode === "live"
								? "bg-card text-foreground shadow-xs border border-border/60"
								: "text-muted-foreground hover:text-foreground",
						)}
					>
						<CloudSnow className="h-3.5 w-3.5" aria-hidden="true" />
						Live weather
					</button>
					<button
						type="button"
						aria-pressed={mode === "scenario"}
						onClick={() => onModeChange("scenario")}
						className={cn(
							"inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
							mode === "scenario"
								? "bg-card text-foreground shadow-xs border border-border/60"
								: "text-muted-foreground hover:text-foreground",
						)}
					>
						<SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
						Storm scenario
					</button>
				</div>
			</div>

			<div className="grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_11rem] gap-4 items-start pt-1">
				{mode === "live" ? (
					<div className="space-y-3 min-w-0">
						<div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-muted/30 px-3.5 py-2.5">
							<div className="min-w-0 space-y-0.5">
								<div className="flex items-center gap-2 flex-wrap">
									<span className="text-lg font-semibold tabular-nums">
										{weatherLoading && !liveWeather
											? "Fetching…"
											: liveWeather
												? `${liveWeather.tempC} °C`
												: "—"}
									</span>
									<span className="text-xs text-muted-foreground">
										{locationLabel || `${DEFAULT_WEATHER_LOCATION.name} (default)`}
									</span>
									{liveWeather?.source === "fallback" && (
										<span className="text-[11px] font-medium px-1.5 py-0.5 rounded bg-amber-50 text-amber-900 border border-amber-200">
											Offline fallback
										</span>
									)}
								</div>
								{liveWeather && liveWeather.source === "open-meteo" && (
									<p className="text-xs text-muted-foreground tabular-nums flex flex-wrap items-center gap-x-3 gap-y-0.5">
										{liveWeather.apparentTempC !== undefined && (
											<span>Feels like {liveWeather.apparentTempC} °C</span>
										)}
										{liveWeather.windSpeedKmh !== undefined && (
											<span className="inline-flex items-center gap-1">
												<Wind className="h-3 w-3" aria-hidden="true" />
												{liveWeather.windSpeedKmh} km/h
											</span>
										)}
										<span>via Open-Meteo</span>
									</p>
								)}
							</div>

							<button
								type="button"
								onClick={onRefreshWeather}
								disabled={weatherLoading}
								aria-label="Refresh live weather"
								className="inline-flex h-8 items-center gap-1.5 rounded-md border bg-background px-2.5 text-xs font-medium hover:bg-accent disabled:opacity-50 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring shrink-0"
							>
								{weatherLoading ? (
									<Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
								) : (
									<RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
								)}
								Refresh
							</button>
						</div>

						{locationControl}
					</div>
				) : (
					<div className="space-y-2.5 min-w-0">
						<div className="flex flex-wrap items-center gap-2">
							{SCENARIO_PRESETS.map((preset) => {
								const active =
									!Number.isNaN(numericScenario) && numericScenario === preset.tempC;
								return (
									<button
										key={preset.tempC}
										type="button"
										aria-pressed={active}
										onClick={() => onScenarioTempChange(String(preset.tempC))}
										className={cn(
											"h-9 rounded-md border px-3 text-xs font-medium tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
											active
												? "border-primary bg-primary text-primary-foreground"
												: "border-input bg-background hover:bg-accent",
										)}
									>
										{preset.label} ({preset.tempC} °C)
									</button>
								);
							})}

							<div className="flex items-center gap-2">
								<label
									htmlFor={scenarioInputId}
									className="text-xs text-muted-foreground shrink-0"
								>
									Custom
								</label>
								<div className="relative w-24">
									<input
										id={scenarioInputId}
										type="number"
										inputMode="decimal"
										step="0.5"
										min={-50}
										max={40}
										value={scenarioTemp}
										onChange={(e) => onScenarioTempChange(e.target.value)}
										className="flex h-9 w-full rounded-md border border-input bg-background pl-2.5 pr-7 text-base sm:text-sm tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
									/>
									<span className="pointer-events-none absolute inset-y-0 right-2 flex items-center text-xs text-muted-foreground">
										°C
									</span>
								</div>
							</div>
						</div>
					</div>
				)}

				{/* Starting indoor temperature */}
				<div className="space-y-1">
					<label
						htmlFor={indoorInputId}
						className="block text-xs font-medium text-muted-foreground"
					>
						Current indoor temp
					</label>
					<div className="relative">
						<input
							id={indoorInputId}
							type="number"
							inputMode="decimal"
							step="0.5"
							min={-10}
							max={35}
							value={indoorTemp}
							onChange={(e) => onIndoorTempChange(e.target.value)}
							className="flex h-9 w-full rounded-md border border-input bg-background pl-3 pr-8 text-base sm:text-sm tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
						/>
						<span className="pointer-events-none absolute inset-y-0 right-2.5 flex items-center text-xs text-muted-foreground">
							°C
						</span>
					</div>
				</div>
			</div>
		</section>
	);
}
