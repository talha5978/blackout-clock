import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { AppHeader } from "~/components/app-header";
import { HouseholdForm, type HouseholdFormValues } from "~/components/household-form";
import { SimulationResults } from "~/components/simulation-results";
import { WeatherControls, type WeatherMode } from "~/components/weather-controls";
import { LocationPicker } from "~/components/location-picker";
import { usePersistedLocation } from "~/lib/location-storage";
import { getCurrentUserFn } from "~/server/auth.functions";
import { getLiveWeatherFn, simulateFn } from "~/server/household.functions";
import type { ThermalSimulationResult } from "~/lib/thermal";
import type { WeatherResult } from "~/lib/weather";

export const Route = createFileRoute("/simulate")({
	beforeLoad: async () => {
		const { user, profile } = await getCurrentUserFn();
		return { user, profile };
	},
	component: SimulatePage,
});

function SimulatePage() {
	const { user, profile } = Route.useRouteContext();
	const [isSubmitting, setIsSubmitting] = useState(false);
	const [result, setResult] = useState<ThermalSimulationResult | null>(null);
	const [weatherSource, setWeatherSource] = useState<"provided" | "open-meteo" | "fallback">();

	const [weatherMode, setWeatherMode] = useState<WeatherMode>("live");
	const [scenarioTemp, setScenarioTemp] = useState<string>("-15");
	const [indoorTemp, setIndoorTemp] = useState<string>("20");
	const [location, setLocation] = usePersistedLocation();
	const [liveWeather, setLiveWeather] = useState<WeatherResult | null>(null);
	const [weatherLoading, setWeatherLoading] = useState(false);

	const refreshWeather = useCallback(async () => {
		setWeatherLoading(true);
		try {
			const w = await getLiveWeatherFn({
				data:
					location.latitude != null && location.longitude != null
						? { latitude: location.latitude, longitude: location.longitude }
						: undefined,
			});
			setLiveWeather(w);
		} catch {
			// Fallback handled by server
		} finally {
			setWeatherLoading(false);
		}
	}, [location.latitude, location.longitude]);

	useEffect(() => {
		refreshWeather();
	}, [refreshWeather]);

	async function handleSubmit(values: HouseholdFormValues) {
		setIsSubmitting(true);
		try {
			const parsedIndoor = Number(indoorTemp);
			const validIndoor = !Number.isNaN(parsedIndoor) && indoorTemp.trim() !== "" ? parsedIndoor : 20;

			const parsedScenario = Number(scenarioTemp);
			const useScenario =
				weatherMode === "scenario" && !Number.isNaN(parsedScenario) && scenarioTemp.trim() !== "";

			const data = await simulateFn({
				data: {
					floorAreaM2: values.floorAreaM2,
					insulation: values.insulation,
					floors: values.floors ?? 1,
					occupants: values.occupants ?? 1,
					vulnerableCount: values.vulnerableCount ?? 0,
					indoorTempC: validIndoor,
					outdoorTempC: useScenario ? parsedScenario : undefined,
					latitude: !useScenario && location.latitude != null ? location.latitude : undefined,
					longitude: !useScenario && location.longitude != null ? location.longitude : undefined,
				},
			});

			if (!data?.result) {
				throw new Error("No simulation result returned");
			}

			setResult(data.result);
			setWeatherSource(data.weatherSource);
		} catch (err: any) {
			toast.error(err?.message || "Simulation failed. Check your inputs and try again.");
		} finally {
			setIsSubmitting(false);
		}
	}

	return (
		<div className="min-h-screen flex flex-col bg-background">
			<AppHeader user={user} profile={profile} maxWidth="6xl" />

			<main className="flex-1 max-w-6xl mx-auto w-full px-4 sm:px-6 py-8 space-y-6">
				<div className="space-y-1.5 max-w-2xl">
					<h1 className="text-2xl sm:text-3xl font-bold tracking-tight [text-wrap:balance]">
						How long does your home stay safe?
					</h1>
					<p className="text-sm sm:text-base text-muted-foreground [text-wrap:pretty]">
						Simulate how fast your home cools during a winter power outage using live Open-Meteo
						weather or a custom storm scenario.
					</p>
				</div>

				<WeatherControls
					mode={weatherMode}
					onModeChange={setWeatherMode}
					scenarioTemp={scenarioTemp}
					onScenarioTempChange={setScenarioTemp}
					indoorTemp={indoorTemp}
					onIndoorTempChange={setIndoorTemp}
					liveWeather={liveWeather}
					weatherLoading={weatherLoading}
					locationLabel={location.label}
					onRefreshWeather={refreshWeather}
					locationControl={
						<LocationPicker
							value={location}
							onChange={setLocation}
							label="City or coordinates"
							helperText="Optional. Uses Chicago by default if left empty."
						/>
					}
				/>

				<div className="grid lg:grid-cols-[minmax(0,25rem)_minmax(0,1fr)] gap-6 items-start">
					<section
						aria-label="Home thermal profile"
						className="rounded-xl border bg-card p-5 sm:p-6"
					>
						<h2 className="text-base font-semibold mb-4">Home details</h2>
						<HouseholdForm
							compact
							submitLabel={
								weatherMode === "live" && liveWeather
									? `Run simulation (${liveWeather.tempC} °C live)`
									: weatherMode === "scenario"
										? `Run simulation (${scenarioTemp || "-15"} °C)`
										: "Run simulation"
							}
							onSubmit={handleSubmit}
							isSubmitting={isSubmitting}
						/>
					</section>

					<div className="min-w-0">
						{result ? (
							<SimulationResults
								result={result}
								weatherSource={weatherSource}
								locationLabel={location.label}
							/>
						) : (
							<div className="rounded-xl border border-dashed bg-card p-10 text-center text-muted-foreground text-sm space-y-2">
								<p className="font-medium text-foreground">
									Countdown &amp; action plan appear here
								</p>
								<p className="max-w-md mx-auto">
									Enter your floor area, insulation, and occupants, then run the simulation.
									Adding vulnerable occupants raises the danger threshold from 10 °C to
									14–16 °C.
								</p>
							</div>
						)}
					</div>
				</div>
			</main>
		</div>
	);
}
