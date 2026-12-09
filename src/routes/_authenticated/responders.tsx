import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import {
	AlertTriangle,
	CheckCircle2,
	CloudLightning,
	CloudSnow,
	DatabaseZap,
	MapPin,
	RefreshCw,
	Search,
	ShieldAlert,
	Truck,
	Users,
} from "lucide-react";
import {
	listResponderHouseholdsFn,
	runStormSimulationFn,
	seedDemoHouseholdsFn,
	upsertDispatchFn,
} from "~/server/household.functions";
import { updateMyRoleFn } from "~/server/auth.functions";
import type { DispatchStatus, ResponderHousehold } from "~/services/household.service.server";
import { ResponderMap } from "~/components/responder-map";
import { LocationPicker } from "~/components/location-picker";
import { usePersistedLocation } from "~/lib/location-storage";
import { simulateHouseholdThermal } from "~/lib/thermal";
import { cn } from "~/lib/utils";

export const Route = createFileRoute("/_authenticated/responders")({
	component: RespondersPage,
});

const RISK_BADGE: Record<string, string> = {
	low: "bg-emerald-50 text-emerald-900 border-emerald-200",
	moderate: "bg-amber-50 text-amber-900 border-amber-200",
	high: "bg-orange-50 text-orange-950 border-orange-200",
	critical: "bg-red-50 text-red-900 border-red-200",
};

const DISPATCH_META: Record<DispatchStatus, { label: string; cls: string }> = {
	pending: { label: "Needs check", cls: "bg-muted text-muted-foreground border-border" },
	en_route: { label: "En route", cls: "bg-sky-50 text-sky-900 border-sky-200" },
	contacted: { label: "Contacted / safe", cls: "bg-emerald-50 text-emerald-900 border-emerald-200" },
	evacuated: { label: "Evacuated", cls: "bg-slate-100 text-slate-900 border-slate-300" },
};

const DISPATCH_OPTIONS: { value: DispatchStatus; label: string }[] = [
	{ value: "pending", label: "Needs check" },
	{ value: "en_route", label: "En route" },
	{ value: "contacted", label: "Contacted" },
	{ value: "evacuated", label: "Evacuated" },
];

function formatHours(h: number | null): string {
	if (h == null) return "—";
	const n = Number(h);
	if (n >= 999) return "Safe";
	if (n < 1) return `${Math.round(n * 60)} min`;
	if (n < 10) return `${n.toFixed(1)} h`;
	return `${Math.round(n)} h`;
}

function RespondersPage() {
	const { profile } = Route.useRouteContext();
	const router = useRouter();
	const [persistedLocation, setPersistedLocation] = usePersistedLocation();

	const [rows, setRows] = useState<ResponderHousehold[]>([]);
	const [loading, setLoading] = useState(true);
	const [forbidden, setForbidden] = useState(false);
	const [enablingRole, setEnablingRole] = useState(false);

	const [stormTemp, setStormTemp] = useState("-20");
	const [runningSim, setRunningSim] = useState(false);
	const [seeding, setSeeding] = useState(false);

	const [searchQuery, setSearchQuery] = useState("");
	const [riskFilter, setRiskFilter] = useState<"all" | "urgent" | "vulnerable">("all");
	const [statusFilter, setStatusFilter] = useState<"all" | DispatchStatus>("all");

	const [selectedId, setSelectedId] = useState<string | null>(null);
	const [dispatchStatus, setDispatchStatus] = useState<DispatchStatus>("pending");
	const [dispatchNotes, setDispatchNotes] = useState("");
	const [savingDispatch, setSavingDispatch] = useState(false);

	const load = useCallback(async () => {
		setLoading(true);
		setForbidden(false);
		try {
			const res = await listResponderHouseholdsFn();
			const list = res.households ?? [];
			setRows(list);
			setSelectedId((prev) => {
				if (prev && list.some((r) => r.id === prev)) return prev;
				return list[0]?.id ?? null;
			});
		} catch (err: any) {
			if (err?.status === 403 || /responder role required/i.test(err?.message || "")) {
				setForbidden(true);
			} else {
				toast.error(err?.message || "Unable to load responder triage list.");
			}
		} finally {
			setLoading(false);
		}
	}, []);

	useEffect(() => {
		load();
	}, [load]);

	const selectedHome = useMemo(() => rows.find((r) => r.id === selectedId) ?? null, [rows, selectedId]);

	// Sync dispatch form fields when selecting another home
	useEffect(() => {
		if (!selectedHome) return;
		setDispatchStatus((selectedHome.dispatch?.status as DispatchStatus) ?? "pending");
		setDispatchNotes(selectedHome.dispatch?.notes ?? "");
	}, [selectedHome?.id, selectedHome?.dispatch?.status, selectedHome?.dispatch?.notes]);

	const filteredRows = useMemo(() => {
		const q = searchQuery.trim().toLowerCase();
		return rows.filter((r) => {
			if (q) {
				const hay = `${r.label || ""} ${r.address_text || ""}`.toLowerCase();
				if (!hay.includes(q)) return false;
			}
			if (riskFilter === "urgent") {
				if (r.last_risk_level !== "critical" && r.last_risk_level !== "high") return false;
			} else if (riskFilter === "vulnerable") {
				if (r.vulnerable_count <= 0) return false;
			}
			if (statusFilter !== "all") {
				const currentStatus = (r.dispatch?.status as DispatchStatus) ?? "pending";
				if (currentStatus !== statusFilter) return false;
			}
			return true;
		});
	}, [rows, searchQuery, riskFilter, statusFilter]);

	const stats = useMemo(() => {
		let criticalOrHigh = 0;
		let vulnerableTotal = 0;
		let activeDispatches = 0;
		for (const r of rows) {
			if (r.last_risk_level === "critical" || r.last_risk_level === "high") criticalOrHigh++;
			vulnerableTotal += r.vulnerable_count;
			const st = r.dispatch?.status;
			if (st === "en_route" || st === "contacted" || st === "evacuated") activeDispatches++;
		}
		return { total: rows.length, criticalOrHigh, vulnerableTotal, activeDispatches };
	}, [rows]);

	const selectedSimulation = useMemo(() => {
		if (!selectedHome || selectedHome.last_outdoor_temp_c == null) return null;
		return simulateHouseholdThermal({
			floorAreaM2: Number(selectedHome.floor_area_m2),
			insulation: selectedHome.insulation as "poor" | "average" | "good" | "excellent",
			floors: selectedHome.floors,
			occupants: selectedHome.occupants,
			vulnerableCount: selectedHome.vulnerable_count,
			outdoorTempC: Number(selectedHome.last_outdoor_temp_c),
		});
	}, [selectedHome]);

	async function handleEnableResponder() {
		setEnablingRole(true);
		try {
			await updateMyRoleFn({ data: { role: "both" } });
			await router.invalidate();
			toast.success("Responder access enabled");
			await load();
		} catch (err: any) {
			toast.error(err?.message || "Unable to update role.");
		} finally {
			setEnablingRole(false);
		}
	}

	async function handleSeedDemo() {
		setSeeding(true);
		try {
			const res = await seedDemoHouseholdsFn({
				data: {
					latitude: persistedLocation.latitude,
					longitude: persistedLocation.longitude,
					areaName: persistedLocation.label,
				},
			});
			toast.success(
				`Seeded ${res?.seeded ?? 0} sample homes at ${res?.outdoorTempC ?? "—"} °C (${res?.weatherSource === "open-meteo" ? "live weather" : "fallback"})`,
			);
			await load();
		} catch (err: any) {
			toast.error(err?.message || "Failed to seed sample community homes.");
		} finally {
			setSeeding(false);
		}
	}

	async function handleStormSim(useLiveWeather: boolean) {
		let tempArg: number | undefined;
		if (!useLiveWeather) {
			const parsed = Number(stormTemp);
			if (Number.isNaN(parsed) || parsed < -50 || parsed > 40) {
				toast.error("Enter a temperature between −50 °C and 40 °C.");
				return;
			}
			tempArg = parsed;
		}

		setRunningSim(true);
		try {
			const res = await runStormSimulationFn({
				data: {
					outdoorTempC: tempArg,
					latitude: persistedLocation.latitude,
					longitude: persistedLocation.longitude,
				},
			});
			toast.success(`Updated ${res?.updated ?? 0} demo homes at ${res?.outdoorTempC ?? "—"} °C`);
			await load();
		} catch (err: any) {
			toast.error(err?.message || "Simulation failed.");
		} finally {
			setRunningSim(false);
		}
	}

	async function handleSaveDispatch(e: React.FormEvent) {
		e.preventDefault();
		if (!selectedHome) return;
		setSavingDispatch(true);
		try {
			const res = await upsertDispatchFn({
				data: {
					householdId: selectedHome.id,
					status: dispatchStatus,
					notes: dispatchNotes,
				},
			});
			setRows((prev) =>
				prev.map((r) => (r.id === selectedHome.id ? { ...r, dispatch: res.dispatch } : r)),
			);
			toast.success(`Dispatch status saved: ${DISPATCH_META[dispatchStatus].label}`);
		} catch (err: any) {
			toast.error(err?.message || "Unable to save dispatch update.");
		} finally {
			setSavingDispatch(false);
		}
	}

	if (forbidden) {
		return (
			<div className="max-w-lg mx-auto rounded-xl border bg-card p-6 sm:p-8 space-y-5 text-center">
				<ShieldAlert className="h-9 w-9 mx-auto text-telemetry" aria-hidden="true" />
				<div className="space-y-2">
					<h1 className="text-xl font-bold tracking-tight">Responder access required</h1>
					<p className="text-sm text-muted-foreground [text-wrap:pretty]">
						Your account is currently set to{" "}
						<span className="font-medium text-foreground">{profile?.role || "household"}</span>.
						Enable Responder mode to view community triage, dispatch welfare checks, and simulate
						outage scenarios.
					</p>
				</div>
				<div className="flex flex-wrap justify-center gap-2.5 pt-1">
					<button
						type="button"
						onClick={handleEnableResponder}
						disabled={enablingRole}
						className="inline-flex h-10 items-center px-4 rounded-md bg-primary text-primary-foreground text-sm font-medium hover:opacity-90 disabled:opacity-50 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
					>
						{enablingRole ? "Enabling…" : "Enable responder mode"}
					</button>
					<Link
						to="/complete-profile"
						className="inline-flex h-10 items-center px-4 rounded-md border text-sm font-medium hover:bg-accent transition-colors"
					>
						Profile settings
					</Link>
					<Link
						to="/dashboard"
						className="inline-flex h-10 items-center px-4 rounded-md text-sm text-muted-foreground hover:text-foreground transition-colors"
					>
						Back to my homes
					</Link>
				</div>
			</div>
		);
	}

	return (
		<div className="space-y-6">
			{/* Page header */}
			<div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
				<div>
					<h1 className="text-2xl font-bold tracking-tight">Responder command &amp; triage</h1>
					<p className="text-sm text-muted-foreground mt-1">
						Monitor opted-in households ordered by shortest time to danger, coordinate welfare
						checks, and test weather scenarios.
					</p>
				</div>
				<div className="flex flex-wrap items-center gap-2 shrink-0">
					<button
						type="button"
						onClick={handleSeedDemo}
						disabled={seeding}
						className="inline-flex items-center gap-1.5 h-9 px-3 rounded-md border bg-card text-xs font-medium hover:bg-accent disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
					>
						<DatabaseZap className="h-3.5 w-3.5 text-telemetry" aria-hidden="true" />
						{seeding ? "Seeding…" : "Seed 18 sample homes"}
					</button>
					<button
						type="button"
						onClick={load}
						disabled={loading}
						className="inline-flex items-center gap-1.5 h-9 px-3 rounded-md border bg-card text-xs font-medium hover:bg-accent disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
					>
						<RefreshCw
							className={cn("h-3.5 w-3.5", loading && "animate-spin")}
							aria-hidden="true"
						/>
						Refresh
					</button>
				</div>
			</div>

			{/* Summary KPIs */}
			<div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
				<div className="rounded-xl border bg-card p-4">
					<p className="text-xs font-medium text-muted-foreground">Monitored homes</p>
					<p className="text-2xl font-bold tabular-nums mt-1">{stats.total}</p>
				</div>
				<div className="rounded-xl border bg-card p-4">
					<p className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
						<AlertTriangle className="h-3.5 w-3.5 text-orange-600" aria-hidden="true" />
						Critical or high
					</p>
					<p className="text-2xl font-bold tabular-nums mt-1">{stats.criticalOrHigh}</p>
				</div>
				<div className="rounded-xl border bg-card p-4">
					<p className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
						<Users className="h-3.5 w-3.5 text-telemetry" aria-hidden="true" />
						Vulnerable occupants
					</p>
					<p className="text-2xl font-bold tabular-nums mt-1">{stats.vulnerableTotal}</p>
				</div>
				<div className="rounded-xl border bg-card p-4">
					<p className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
						<Truck className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
						Active / checked
					</p>
					<p className="text-2xl font-bold tabular-nums mt-1">{stats.activeDispatches}</p>
				</div>
			</div>

			{/* Area weather & storm stress-test controls */}
			<section
				aria-label="Community weather controls"
				className="rounded-xl border bg-card p-4 sm:p-5 space-y-4"
			>
				<div className="grid lg:grid-cols-[minmax(0,1fr)_auto] gap-4 items-end">
					<LocationPicker
						value={persistedLocation}
						onChange={setPersistedLocation}
						label="Target area for live weather & sample seeding"
						helperText="Remembered across pages. Applies when running live regional weather or seeding sample homes."
					/>

					<div className="flex flex-wrap items-center gap-2">
						<button
							type="button"
							onClick={() => handleStormSim(true)}
							disabled={runningSim}
							className="inline-flex items-center gap-1.5 h-10 px-3.5 rounded-md border bg-background text-xs font-medium hover:bg-accent disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
						>
							<CloudSnow className="h-3.5 w-3.5 text-telemetry" aria-hidden="true" />
							Apply live weather
						</button>

						<div className="flex items-center gap-1.5">
							<label htmlFor="responder-storm-temp" className="sr-only">
								Storm temperature (°C)
							</label>
							<div className="relative w-24">
								<input
									id="responder-storm-temp"
									type="number"
									inputMode="decimal"
									min={-50}
									max={40}
									step={1}
									value={stormTemp}
									onChange={(e) => setStormTemp(e.target.value)}
									className="flex h-10 w-full rounded-md border border-input bg-background pl-2.5 pr-7 text-base sm:text-sm tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
								/>
								<span className="pointer-events-none absolute inset-y-0 right-2 flex items-center text-xs text-muted-foreground">
									°C
								</span>
							</div>
							<button
								type="button"
								onClick={() => handleStormSim(false)}
								disabled={runningSim}
								className="inline-flex items-center gap-1.5 h-10 px-3.5 rounded-md bg-primary text-primary-foreground text-xs font-medium hover:opacity-90 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
							>
								<CloudLightning className="h-3.5 w-3.5" aria-hidden="true" />
								{runningSim ? "Updating…" : "Simulate storm"}
							</button>
						</div>
					</div>
				</div>
			</section>

			{loading ? (
				<div className="grid lg:grid-cols-[minmax(0,1fr)_24rem] gap-6">
					<div className="h-96 rounded-xl border bg-card/60 animate-pulse" />
					<div className="h-96 rounded-xl border bg-card/60 animate-pulse" />
				</div>
			) : rows.length === 0 ? (
				<div className="rounded-xl border border-dashed bg-card p-10 text-center space-y-3">
					<p className="text-base font-semibold">No monitored households yet</p>
					<p className="text-sm text-muted-foreground max-w-md mx-auto">
						Homes appear automatically when residents opt in to share with responders. You can
						also seed 18 sample homes around your chosen city to test the full triage map and
						dispatch workflow.
					</p>
					<button
						type="button"
						onClick={handleSeedDemo}
						disabled={seeding}
						className="inline-flex items-center gap-1.5 h-10 px-4 rounded-md bg-primary text-primary-foreground text-sm font-medium hover:opacity-90 disabled:opacity-50"
					>
						<DatabaseZap className="h-4 w-4" aria-hidden="true" />
						{seeding ? "Seeding…" : "Seed 18 sample homes"}
					</button>
				</div>
			) : (
				<div className="grid lg:grid-cols-[minmax(0,1fr)_minmax(0,24rem)] gap-6 items-start">
					{/* Left column: Map + Triage queue */}
					<div className="space-y-4 min-w-0">
						<ResponderMap
							households={filteredRows}
							selectedId={selectedId}
							onSelect={setSelectedId}
							center={persistedLocation}
						/>

						{/* Filter bar */}
						<div className="rounded-xl border bg-card p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
							<div className="relative flex-1 min-w-0">
								<Search
									className="h-4 w-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
									aria-hidden="true"
								/>
								<label htmlFor="triage-search" className="sr-only">
									Filter households by name or address
								</label>
								<input
									id="triage-search"
									type="text"
									value={searchQuery}
									onChange={(e) => setSearchQuery(e.target.value)}
									placeholder="Search by home or street…"
									className="flex h-9 w-full rounded-md border border-input bg-background pl-9 pr-3 text-base sm:text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
								/>
							</div>

							<div className="flex flex-wrap items-center gap-2">
								<select
									aria-label="Filter by risk or vulnerability"
									value={riskFilter}
									onChange={(e) => setRiskFilter(e.target.value as typeof riskFilter)}
									className="h-9 rounded-md border border-input bg-background px-2.5 text-xs font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
								>
									<option value="all">All risks ({rows.length})</option>
									<option value="urgent">
										Critical &amp; high ({stats.criticalOrHigh})
									</option>
									<option value="vulnerable">Has vulnerable occupants</option>
								</select>

								<select
									aria-label="Filter by dispatch status"
									value={statusFilter}
									onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
									className="h-9 rounded-md border border-input bg-background px-2.5 text-xs font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
								>
									<option value="all">All statuses</option>
									<option value="pending">Needs check</option>
									<option value="en_route">En route</option>
									<option value="contacted">Contacted / safe</option>
									<option value="evacuated">Evacuated</option>
								</select>
							</div>
						</div>

						{/* Urgency queue list */}
						<div className="rounded-xl border bg-card overflow-hidden">
							<div className="px-4 py-2.5 border-b bg-muted/30 flex items-center justify-between text-xs text-muted-foreground">
								<span>Urgency queue (shortest safe time first)</span>
								<span className="tabular-nums">{filteredRows.length} shown</span>
							</div>

							{filteredRows.length === 0 ? (
								<div className="p-8 text-center text-sm text-muted-foreground space-y-2">
									<p>No households match these filters.</p>
									<button
										type="button"
										onClick={() => {
											setSearchQuery("");
											setRiskFilter("all");
											setStatusFilter("all");
										}}
										className="text-xs underline underline-offset-4 hover:text-foreground"
									>
										Clear filters
									</button>
								</div>
							) : (
								<ul
									className="divide-y max-h-[420px] overflow-y-auto"
									aria-label="Urgency queue"
								>
									{filteredRows.map((r) => {
										const isSelected = r.id === selectedId;
										const dispatchState =
											(r.dispatch?.status as DispatchStatus) ?? "pending";
										const dispatchMeta = DISPATCH_META[dispatchState];

										return (
											<li key={r.id}>
												<button
													type="button"
													onClick={() => setSelectedId(r.id)}
													className={cn(
														"w-full px-4 py-3 text-left flex items-center justify-between gap-3 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
														isSelected ? "bg-accent/70" : "hover:bg-muted/40",
													)}
												>
													<div className="min-w-0 space-y-0.5">
														<div className="flex items-center gap-2 flex-wrap">
															<span className="font-medium text-sm truncate">
																{r.label || "Opted-in home"}
															</span>
															{r.is_demo && (
																<span className="text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded bg-muted text-muted-foreground">
																	Sample
																</span>
															)}
															<span
																className={cn(
																	"text-[11px] font-medium px-2 py-0.5 rounded-full border",
																	dispatchMeta.cls,
																)}
															>
																{dispatchMeta.label}
															</span>
														</div>
														<p className="text-xs text-muted-foreground truncate">
															{r.address_text || "No street address"} ·{" "}
															{r.occupants} ppl
															{r.vulnerable_count > 0 && (
																<span className="text-red-700 font-medium">
																	{" "}
																	({r.vulnerable_count} vulnerable)
																</span>
															)}
														</p>
													</div>

													<div className="text-right shrink-0 space-y-1">
														<div className="text-sm font-bold tabular-nums">
															{formatHours(r.last_hours_to_danger)}
														</div>
														{r.last_risk_level && (
															<span
																className={cn(
																	"inline-block text-[10px] font-semibold uppercase tracking-wide px-2 py-0.5 rounded-full border",
																	RISK_BADGE[r.last_risk_level] ?? "",
																)}
															>
																{r.last_risk_level}
															</span>
														)}
													</div>
												</button>
											</li>
										);
									})}
								</ul>
							)}
						</div>
					</div>

					{/* Right column: Selected household triage & dispatch */}
					<aside
						aria-label="Selected household triage"
						className="rounded-xl border bg-card p-5 space-y-5 lg:sticky lg:top-20"
					>
						{selectedHome ? (
							<>
								<div className="space-y-1.5">
									<div className="flex items-start justify-between gap-2">
										<h2 className="text-base font-bold leading-snug">
											{selectedHome.label || "Opted-in home"}
										</h2>
										{selectedHome.last_risk_level && (
											<span
												className={cn(
													"text-[11px] font-semibold uppercase tracking-wide px-2 py-0.5 rounded-full border shrink-0",
													RISK_BADGE[selectedHome.last_risk_level] ?? "",
												)}
											>
												{selectedHome.last_risk_level}
											</span>
										)}
									</div>
									{selectedHome.address_text && (
										<p className="text-xs text-muted-foreground flex items-center gap-1">
											<MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
											<span>{selectedHome.address_text}</span>
										</p>
									)}
								</div>

								{/* Key thermal facts */}
								<dl className="grid grid-cols-2 gap-3 rounded-lg border bg-muted/25 p-3.5 text-xs">
									<div>
										<dt className="text-muted-foreground">Time to danger</dt>
										<dd className="text-lg font-bold tabular-nums mt-0.5">
											{formatHours(selectedHome.last_hours_to_danger)}
										</dd>
									</div>
									<div>
										<dt className="text-muted-foreground">Danger threshold</dt>
										<dd className="text-lg font-bold tabular-nums mt-0.5">
											{selectedHome.last_danger_threshold_c ?? 10} °C
										</dd>
									</div>
									<div>
										<dt className="text-muted-foreground">Outdoor temp</dt>
										<dd className="font-semibold tabular-nums mt-0.5">
											{selectedHome.last_outdoor_temp_c != null
												? `${selectedHome.last_outdoor_temp_c} °C`
												: "—"}
										</dd>
									</div>
									<div>
										<dt className="text-muted-foreground">Building</dt>
										<dd className="font-semibold capitalize mt-0.5">
											{selectedHome.floor_area_m2} m² · {selectedHome.insulation}
										</dd>
									</div>
									<div>
										<dt className="text-muted-foreground">Occupants</dt>
										<dd className="font-semibold tabular-nums mt-0.5">
											{selectedHome.occupants} total
										</dd>
									</div>
									<div>
										<dt className="text-muted-foreground">Vulnerable</dt>
										<dd
											className={cn(
												"font-semibold tabular-nums mt-0.5",
												selectedHome.vulnerable_count > 0 && "text-red-700",
											)}
										>
											{selectedHome.vulnerable_count}
										</dd>
									</div>
								</dl>

								{selectedSimulation && (
									<div className="text-xs text-muted-foreground border-t pt-3 space-y-1">
										<p className="font-medium text-foreground">Thermal summary</p>
										<p>
											{selectedSimulation.summary} (decay k ={" "}
											<span className="tabular-nums">{selectedSimulation.k}</span> /h).
										</p>
									</div>
								)}

								{/* Dispatch action form */}
								<form onSubmit={handleSaveDispatch} className="space-y-4 border-t pt-4">
									<div className="space-y-2">
										<span className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground">
											Welfare &amp; dispatch status
										</span>
										<div
											className="grid grid-cols-2 gap-1.5"
											role="group"
											aria-label="Dispatch status"
										>
											{DISPATCH_OPTIONS.map((opt) => (
												<button
													key={opt.value}
													type="button"
													aria-pressed={dispatchStatus === opt.value}
													onClick={() => setDispatchStatus(opt.value)}
													className={cn(
														"h-9 rounded-md border px-2.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
														dispatchStatus === opt.value
															? "border-primary bg-primary text-primary-foreground"
															: "border-input bg-background hover:bg-accent",
													)}
												>
													{opt.label}
												</button>
											))}
										</div>
									</div>

									<div className="space-y-1.5">
										<label htmlFor="dispatch-notes" className="block text-xs font-medium">
											Responder notes
										</label>
										<textarea
											id="dispatch-notes"
											rows={3}
											value={dispatchNotes}
											onChange={(e) => setDispatchNotes(e.target.value)}
											placeholder="e.g. Unit 4 dispatched with blankets, or family confirmed safe at shelter"
											className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-base sm:text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
										/>
									</div>

									<button
										type="submit"
										disabled={savingDispatch}
										className="w-full h-10 rounded-md bg-primary text-primary-foreground text-sm font-medium hover:opacity-90 disabled:opacity-50 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 flex items-center justify-center gap-1.5"
									>
										<CheckCircle2 className="h-4 w-4" aria-hidden="true" />
										{savingDispatch ? "Saving…" : "Save dispatch update"}
									</button>

									{selectedHome.dispatch?.updated_at && (
										<p className="text-[11px] text-muted-foreground">
											Last updated{" "}
											{new Intl.DateTimeFormat(undefined, {
												hour: "2-digit",
												minute: "2-digit",
												month: "short",
												day: "numeric",
											}).format(new Date(selectedHome.dispatch.updated_at))}
											{selectedHome.dispatch.responder_name
												? ` by ${selectedHome.dispatch.responder_name}`
												: ""}
										</p>
									)}
								</form>
							</>
						) : (
							<p className="text-sm text-muted-foreground text-center py-6">
								Select a household from the map or queue to inspect its thermal profile and
								update dispatch status.
							</p>
						)}
					</aside>
				</div>
			)}
		</div>
	);
}
