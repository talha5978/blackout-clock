import { createFileRoute, Link } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { MapPin, Pencil, Play, Plus, Trash2, Users } from "lucide-react";
import {
	listMyHouseholdsFn,
	createHouseholdFn,
	updateHouseholdFn,
	simulateExistingFn,
	deleteHouseholdFn,
	getLiveWeatherFn,
} from "~/server/household.functions";
import { HouseholdForm, type HouseholdFormValues } from "~/components/household-form";
import { SimulationResults } from "~/components/simulation-results";
import { WeatherControls, type WeatherMode } from "~/components/weather-controls";
import { LocationPicker } from "~/components/location-picker";
import { usePersistedLocation } from "~/lib/location-storage";
import type { HouseholdWithDispatch } from "~/services/household.service.server";
import type { Database } from "~/types/database";
import { simulateHouseholdThermal, type ThermalSimulationResult } from "~/lib/thermal";
import type { WeatherResult } from "~/lib/weather";
import { cn } from "~/lib/utils";

type Household = Database["public"]["Tables"]["households"]["Row"];

export const Route = createFileRoute("/_authenticated/dashboard")({
	component: DashboardPage,
});

const RISK_BADGE: Record<string, string> = {
	low: "bg-emerald-50 text-emerald-900 border-emerald-200",
	moderate: "bg-amber-50 text-amber-900 border-amber-200",
	high: "bg-orange-50 text-orange-950 border-orange-200",
	critical: "bg-red-50 text-red-900 border-red-200",
};

const DISPATCH_BADGE: Record<string, { label: string; cls: string }> = {
	pending: { label: "Shared with responders", cls: "bg-muted text-muted-foreground border-border" },
	en_route: { label: "Responder en route", cls: "bg-sky-50 text-sky-900 border-sky-200" },
	contacted: { label: "Responder checked in", cls: "bg-emerald-50 text-emerald-900 border-emerald-200" },
	evacuated: { label: "Marked evacuated", cls: "bg-slate-100 text-slate-900 border-slate-300" },
};

function buildPreviewFromHousehold(h: Household): ThermalSimulationResult | null {
	if (h.last_outdoor_temp_c == null) return null;
	return simulateHouseholdThermal({
		floorAreaM2: Number(h.floor_area_m2),
		insulation: h.insulation as HouseholdFormValues["insulation"],
		floors: h.floors,
		occupants: h.occupants,
		vulnerableCount: h.vulnerable_count,
		outdoorTempC: Number(h.last_outdoor_temp_c),
	});
}

function DashboardPage() {
	const { profile } = Route.useRouteContext();
	const [households, setHouseholds] = useState<HouseholdWithDispatch[]>([]);
	const [loading, setLoading] = useState(true);

	const [formMode, setFormMode] = useState<"closed" | "create" | "edit">("closed");
	const [editingHome, setEditingHome] = useState<HouseholdWithDispatch | null>(null);
	const [saving, setSaving] = useState(false);

	const [selectedId, setSelectedId] = useState<string | null>(null);
	const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
	const [deletingId, setDeletingId] = useState<string | null>(null);

	// Weather & simulation state (defaults to Live weather, NOT hardcoded -15)
	const [weatherMode, setWeatherMode] = useState<WeatherMode>("live");
	const [scenarioTemp, setScenarioTemp] = useState<string>("-15");
	const [indoorTemp, setIndoorTemp] = useState<string>("20");
	const [fallbackLocation, setFallbackLocation] = usePersistedLocation();
	const [liveWeather, setLiveWeather] = useState<WeatherResult | null>(null);
	const [weatherLoading, setWeatherLoading] = useState(false);

	const [simResult, setSimResult] = useState<ThermalSimulationResult | null>(null);
	const [simWeather, setSimWeather] = useState<"provided" | "open-meteo" | "fallback">();
	const [simLocationLabel, setSimLocationLabel] = useState<string | null>(null);
	const [isPreview, setIsPreview] = useState(false);
	const [simulatingId, setSimulatingId] = useState<string | null>(null);
	const [statusMessage, setStatusMessage] = useState("");

	const selectedHome = useMemo(
		() => households.find((h) => h.id === selectedId) ?? null,
		[households, selectedId],
	);

	const activeLat = selectedHome?.latitude ?? fallbackLocation.latitude;
	const activeLng = selectedHome?.longitude ?? fallbackLocation.longitude;
	const activeLocationLabel = selectedHome?.address_text ?? fallbackLocation.label;

	const refreshWeather = useCallback(async () => {
		setWeatherLoading(true);
		try {
			const w = await getLiveWeatherFn({
				data:
					activeLat != null && activeLng != null
						? { latitude: activeLat, longitude: activeLng }
						: undefined,
			});
			setLiveWeather(w);
		} catch {
			// getLiveWeatherFn falls back cleanly, but keep UI resilient
		} finally {
			setWeatherLoading(false);
		}
	}, [activeLat, activeLng]);

	useEffect(() => {
		refreshWeather();
	}, [refreshWeather]);

	const load = useCallback(async () => {
		try {
			const { households: rows } = await listMyHouseholdsFn();
			const list = rows ?? [];
			setHouseholds(list);
			return list;
		} catch (err: any) {
			toast.error(err?.message || "Unable to load your saved homes. Refresh to try again.");
			return [];
		} finally {
			setLoading(false);
		}
	}, []);

	useEffect(() => {
		load().then((list) => {
			if (list.length > 0) {
				const first = list[0];
				setSelectedId(first.id);
				const preview = buildPreviewFromHousehold(first);
				if (preview) {
					setSimResult(preview);
					setSimWeather(undefined);
					setSimLocationLabel(first.address_text ?? null);
					setIsPreview(true);
				}
			}
		});
	}, [load]);

	function selectHome(h: Household) {
		setSelectedId(h.id);
		setConfirmDeleteId(null);
		const preview = buildPreviewFromHousehold(h);
		if (preview) {
			setSimResult(preview);
			setSimWeather(undefined);
			setSimLocationLabel(h.address_text ?? null);
			setIsPreview(true);
		} else {
			setSimResult(null);
			setIsPreview(false);
		}
	}

	async function runSim(id: string, homeOverride?: Household) {
		const target = homeOverride ?? households.find((h) => h.id === id);
		setSelectedId(id);
		setSimulatingId(id);

		const parsedIndoor = Number(indoorTemp);
		const validIndoor = !Number.isNaN(parsedIndoor) && indoorTemp.trim() !== "" ? parsedIndoor : 20;

		const parsedScenario = Number(scenarioTemp);
		const useScenario =
			weatherMode === "scenario" && !Number.isNaN(parsedScenario) && scenarioTemp.trim() !== "";

		const useLat = target?.latitude ?? fallbackLocation.latitude ?? undefined;
		const useLng = target?.longitude ?? fallbackLocation.longitude ?? undefined;

		try {
			const data = await simulateExistingFn({
				data: {
					householdId: id,
					indoorTempC: validIndoor,
					outdoorTempC: useScenario ? parsedScenario : undefined,
					latitude: !useScenario ? useLat : undefined,
					longitude: !useScenario ? useLng : undefined,
				},
			});
			if (data?.result) {
				setSimResult(data.result);
				setSimWeather(data.weatherSource);
				setSimLocationLabel(target?.address_text ?? fallbackLocation.label ?? null);
				setIsPreview(false);
				setStatusMessage(
					`Simulation updated for ${target?.label || "your home"}: ${data.result.summary}.`,
				);
			}
			await load();
		} catch (err: any) {
			toast.error(err?.message || "Simulation failed. Check your connection and try again.");
		} finally {
			setSimulatingId(null);
		}
	}

	async function handleCreate(values: HouseholdFormValues) {
		setSaving(true);
		try {
			const { household } = await createHouseholdFn({ data: values });
			toast.success("Home saved");
			setFormMode("closed");
			await load();
			if (household?.id) {
				await runSim(household.id, household);
			}
		} catch (err: any) {
			toast.error(err?.message || "Unable to save home. Check the fields and try again.");
		} finally {
			setSaving(false);
		}
	}

	async function handleUpdate(values: HouseholdFormValues) {
		if (!editingHome) return;
		setSaving(true);
		try {
			const { household } = await updateHouseholdFn({
				data: { id: editingHome.id, patch: values },
			});
			toast.success("Home updated");
			setFormMode("closed");
			setEditingHome(null);
			await load();
			if (household?.id) {
				await runSim(household.id, household);
			}
		} catch (err: any) {
			toast.error(err?.message || "Unable to update home. Check the fields and try again.");
		} finally {
			setSaving(false);
		}
	}

	async function handleDelete(id: string) {
		setDeletingId(id);
		try {
			await deleteHouseholdFn({ data: { id } });
			toast.success("Home removed");
			setConfirmDeleteId(null);
			const nextList = await load();
			if (selectedId === id) {
				if (nextList.length > 0) {
					selectHome(nextList[0]);
				} else {
					setSelectedId(null);
					setSimResult(null);
				}
			}
		} catch (err: any) {
			toast.error(err?.message || "Unable to remove home.");
		} finally {
			setDeletingId(null);
		}
	}

	const simulateActionLabel =
		weatherMode === "live"
			? liveWeather
				? `Simulate (${liveWeather.tempC} °C live)`
				: "Simulate (Live)"
			: `Simulate (${scenarioTemp || "-15"} °C)`;

	return (
		<div className="space-y-6">
			{/* Screen-reader live announcement for simulation updates */}
			<div role="status" aria-live="polite" className="sr-only">
				{statusMessage}
			</div>

			{/* Header row */}
			<div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
				<div>
					<h1 className="text-2xl font-bold tracking-tight">My homes</h1>
					<p className="text-sm text-muted-foreground mt-1">
						{profile?.full_name ? `${profile.full_name} — ` : ""}Save home thermal profiles and
						simulate against live local weather or storm scenarios.
					</p>
				</div>
				<button
					type="button"
					onClick={() => {
						setEditingHome(null);
						setFormMode((m) => (m === "create" ? "closed" : "create"));
					}}
					className="inline-flex items-center justify-center gap-1.5 h-10 px-4 rounded-md bg-primary text-primary-foreground text-sm font-medium hover:opacity-90 active:scale-[0.99] transition-[opacity,transform] duration-150 shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
				>
					<Plus className="h-4 w-4" aria-hidden="true" />
					{formMode === "create" ? "Close form" : "Add home"}
				</button>
			</div>

			{/* Create / Edit drawer card */}
			{formMode !== "closed" && (
				<section
					aria-label={formMode === "edit" ? "Edit home" : "Add new home"}
					className="rounded-xl border bg-card p-5 sm:p-6 max-w-xl"
				>
					<h2 className="text-base font-semibold mb-4">
						{formMode === "edit" ? `Edit ${editingHome?.label || "home"}` : "Add a home"}
					</h2>
					<HouseholdForm
						key={editingHome?.id ?? "create"}
						defaultValues={
							formMode === "edit" && editingHome
								? {
										label: editingHome.label ?? "",
										floorAreaM2: Number(editingHome.floor_area_m2),
										insulation:
											editingHome.insulation as HouseholdFormValues["insulation"],
										floors: editingHome.floors,
										occupants: editingHome.occupants,
										vulnerableCount: editingHome.vulnerable_count,
										latitude: editingHome.latitude,
										longitude: editingHome.longitude,
										addressText: editingHome.address_text,
										shareWithResponders: editingHome.share_with_responders,
									}
								: undefined
						}
						onSubmit={formMode === "edit" ? handleUpdate : handleCreate}
						onCancel={() => {
							setFormMode("closed");
							setEditingHome(null);
						}}
						isSubmitting={saving}
						submitLabel={formMode === "edit" ? "Save & re-simulate" : "Save & simulate"}
					/>
				</section>
			)}

			{/* Weather & starting conditions bar */}
			{households.length > 0 && (
				<WeatherControls
					mode={weatherMode}
					onModeChange={setWeatherMode}
					scenarioTemp={scenarioTemp}
					onScenarioTempChange={setScenarioTemp}
					indoorTemp={indoorTemp}
					onIndoorTempChange={setIndoorTemp}
					liveWeather={liveWeather}
					weatherLoading={weatherLoading}
					locationLabel={activeLocationLabel}
					onRefreshWeather={refreshWeather}
					locationControl={
						selectedHome && selectedHome.latitude == null ? (
							<LocationPicker
								value={fallbackLocation}
								onChange={setFallbackLocation}
								label="Temporary city for live weather"
								helperText="This home has no saved location. Pick a city here or edit the home to save it permanently."
							/>
						) : undefined
					}
				/>
			)}

			{loading ? (
				<div className="grid lg:grid-cols-2 gap-6">
					<div className="h-44 rounded-xl border bg-card/60 animate-pulse" />
					<div className="h-72 rounded-xl border bg-card/60 animate-pulse" />
				</div>
			) : households.length === 0 && formMode === "closed" ? (
				<div className="rounded-xl border border-dashed bg-card p-10 text-center space-y-3">
					<p className="text-base font-semibold">No saved homes yet</p>
					<p className="text-sm text-muted-foreground max-w-md mx-auto">
						Save your home’s size, insulation, occupants, and city once to run live winter outage
						countdowns in one click.
					</p>
					<button
						type="button"
						onClick={() => setFormMode("create")}
						className="inline-flex h-10 px-4 items-center gap-1.5 rounded-md bg-primary text-primary-foreground text-sm font-medium hover:opacity-90 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
					>
						<Plus className="h-4 w-4" aria-hidden="true" />
						Add your first home
					</button>
				</div>
			) : households.length > 0 ? (
				<div className="grid lg:grid-cols-[minmax(0,24rem)_minmax(0,1fr)] gap-6 items-start">
					{/* Saved homes list */}
					<ul className="space-y-3" aria-label="Saved homes">
						{households.map((h) => {
							const isSelected = h.id === selectedId;
							const isSimulating = simulatingId === h.id;
							const isConfirmingDelete = confirmDeleteId === h.id;
							const hasFiniteDanger =
								h.last_hours_to_danger != null && Number(h.last_hours_to_danger) < 999;

							return (
								<li
									key={h.id}
									className={cn(
										"rounded-xl border bg-card p-4 space-y-3 transition-colors",
										isSelected
											? "border-primary ring-1 ring-primary"
											: "hover:border-foreground/30",
									)}
								>
									<div className="flex items-start justify-between gap-2">
										<button
											type="button"
											onClick={() => selectHome(h)}
											className="text-left min-w-0 flex-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded"
										>
											<p className="font-semibold truncate">{h.label || "My home"}</p>
											<p className="text-xs text-muted-foreground mt-0.5 tabular-nums">
												{h.floor_area_m2} m² · {h.insulation} · {h.floors}{" "}
												{h.floors === 1 ? "floor" : "floors"}
											</p>
											<p className="text-xs text-muted-foreground mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5">
												<span className="inline-flex items-center gap-1">
													<Users className="h-3 w-3" aria-hidden="true" />
													{h.occupants} {h.occupants === 1 ? "person" : "people"}
													{h.vulnerable_count > 0 &&
														` (${h.vulnerable_count} vulnerable)`}
												</span>
												{h.address_text && (
													<span className="inline-flex items-center gap-1 truncate max-w-[14rem]">
														<MapPin
															className="h-3 w-3 shrink-0"
															aria-hidden="true"
														/>
														<span className="truncate">{h.address_text}</span>
													</span>
												)}
											</p>
										</button>

										{h.last_risk_level && (
											<span
												className={cn(
													"text-[11px] font-semibold uppercase tracking-wide px-2 py-0.5 rounded-full border shrink-0",
													RISK_BADGE[h.last_risk_level] ?? "",
												)}
											>
												{h.last_risk_level}
											</span>
										)}
									</div>

									{h.last_hours_to_danger != null && (
										<p className="text-sm border-t pt-2.5">
											{hasFiniteDanger ? (
												<>
													<span className="font-semibold tabular-nums">
														~{Math.round(Number(h.last_hours_to_danger))} h
													</span>{" "}
													<span className="text-muted-foreground">
														to danger
														{h.last_outdoor_temp_c != null &&
															` at ${h.last_outdoor_temp_c} °C outdoor`}
													</span>
												</>
											) : (
												<span className="text-muted-foreground">
													Stays safe
													{h.last_outdoor_temp_c != null &&
														` at ${h.last_outdoor_temp_c} °C outdoor`}
												</span>
											)}
										</p>
									)}

									{h.share_with_responders && (
										<div className="pt-1">
											{(() => {
												const statusKey = h.dispatch?.status ?? "pending";
												const meta =
													DISPATCH_BADGE[statusKey] ?? DISPATCH_BADGE.pending;
												return (
													<div className="space-y-1">
														<span
															className={cn(
																"inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium",
																meta.cls,
															)}
														>
															{meta.label}
														</span>
														{h.dispatch?.notes && (
															<p className="text-xs text-muted-foreground">
																Responder note: {h.dispatch.notes}
															</p>
														)}
													</div>
												);
											})()}
										</div>
									)}

									<div className="flex flex-wrap items-center gap-2 pt-0.5">
										<button
											type="button"
											disabled={isSimulating}
											onClick={() => runSim(h.id)}
											className="inline-flex items-center gap-1.5 h-9 px-3 rounded-md bg-primary text-primary-foreground text-xs font-medium hover:opacity-90 disabled:opacity-50 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
										>
											<Play className="h-3.5 w-3.5" aria-hidden="true" />
											{isSimulating ? "Running…" : simulateActionLabel}
										</button>

										<button
											type="button"
											onClick={() => {
												setEditingHome(h);
												setFormMode("edit");
												setConfirmDeleteId(null);
											}}
											className="inline-flex items-center gap-1 h-9 px-2.5 rounded-md border text-xs font-medium hover:bg-accent transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
										>
											<Pencil className="h-3.5 w-3.5" aria-hidden="true" />
											Edit
										</button>

										{!isConfirmingDelete ? (
											<button
												type="button"
												onClick={() => setConfirmDeleteId(h.id)}
												aria-label={`Remove ${h.label || "home"}`}
												className="inline-flex items-center gap-1 h-9 px-2.5 rounded-md border text-xs font-medium text-muted-foreground hover:text-destructive hover:border-destructive/40 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
											>
												<Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
												Remove
											</button>
										) : (
											<div className="flex items-center gap-1.5">
												<button
													type="button"
													disabled={deletingId === h.id}
													onClick={() => handleDelete(h.id)}
													className="h-9 px-2.5 rounded-md bg-destructive text-white text-xs font-medium hover:opacity-90 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
												>
													{deletingId === h.id ? "Removing…" : "Confirm remove"}
												</button>
												<button
													type="button"
													onClick={() => setConfirmDeleteId(null)}
													className="h-9 px-2.5 rounded-md border text-xs font-medium hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
												>
													Cancel
												</button>
											</div>
										)}
									</div>
								</li>
							);
						})}
					</ul>

					{/* Active simulation results */}
					<div className="min-w-0">
						{simResult ? (
							<SimulationResults
								result={simResult}
								weatherSource={simWeather}
								locationLabel={simLocationLabel}
								homeLabel={selectedHome?.label || "My home"}
								isPreview={isPreview}
							/>
						) : (
							<div className="rounded-xl border border-dashed bg-card p-10 text-center text-sm text-muted-foreground space-y-2">
								<p className="font-medium text-foreground">No simulation run yet</p>
								<p>
									Select{" "}
									<span className="font-medium text-foreground">{simulateActionLabel}</span>{" "}
									on the home card to calculate your countdown and action plan.
								</p>
							</div>
						)}
					</div>
				</div>
			) : null}

			<div className="pt-4 border-t print:hidden">
				<p className="text-sm text-muted-foreground">
					Testing a different home without saving it?{" "}
					<Link to="/simulate" className="underline underline-offset-4 hover:text-foreground">
						Open the quick simulator
					</Link>
					.
				</p>
			</div>
		</div>
	);
}
