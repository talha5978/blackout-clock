import { createFileRoute, Link } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { AlertTriangle, CloudLightning, RefreshCw, ShieldAlert, Users } from "lucide-react";
import { listResponderHouseholdsFn, runStormSimulationFn } from "~/server/household.functions";
import type { ResponderHousehold } from "~/services/household.service.server";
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

function RespondersPage() {
	const { profile } = Route.useRouteContext();
	const [rows, setRows] = useState<ResponderHousehold[]>([]);
	const [loading, setLoading] = useState(true);
	const [forbidden, setForbidden] = useState(false);
	const [stormTemp, setStormTemp] = useState("-25");
	const [runningStorm, setRunningStorm] = useState(false);

	const load = useCallback(async () => {
		setLoading(true);
		setForbidden(false);
		try {
			const res = await listResponderHouseholdsFn();
			setRows(res.households ?? []);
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

	async function handleStormSim() {
		const temp = Number(stormTemp);
		if (Number.isNaN(temp) || temp < -50 || temp > 10) {
			toast.error("Enter a storm temperature between −50 °C and 10 °C.");
			return;
		}
		setRunningStorm(true);
		try {
			const res = await runStormSimulationFn({ data: { outdoorTempC: temp } });
			toast.success(`Updated ${res?.updated ?? 0} demo households for ${temp} °C`);
			await load();
		} catch (err: any) {
			toast.error(err?.message || "Storm simulation failed.");
		} finally {
			setRunningStorm(false);
		}
	}

	const stats = useMemo(() => {
		let criticalOrHigh = 0;
		let vulnerableTotal = 0;
		for (const r of rows) {
			if (r.last_risk_level === "critical" || r.last_risk_level === "high") criticalOrHigh++;
			vulnerableTotal += r.vulnerable_count;
		}
		return { total: rows.length, criticalOrHigh, vulnerableTotal };
	}, [rows]);

	if (forbidden) {
		return (
			<div className="max-w-lg mx-auto rounded-xl border bg-card p-6 sm:p-8 space-y-4 text-center">
				<ShieldAlert className="h-8 w-8 mx-auto text-muted-foreground" aria-hidden="true" />
				<div className="space-y-1.5">
					<h1 className="text-xl font-bold tracking-tight">Responder access required</h1>
					<p className="text-sm text-muted-foreground">
						Your account role is currently{" "}
						<span className="font-medium text-foreground">{profile?.role || "household"}</span>.
						Switch to <span className="font-medium text-foreground">Responder</span> or{" "}
						<span className="font-medium text-foreground">Both</span> in your profile to view
						community urgency triage.
					</p>
				</div>
				<div className="flex flex-wrap justify-center gap-2 pt-2">
					<Link
						to="/complete-profile"
						className="inline-flex h-10 items-center px-4 rounded-md bg-primary text-primary-foreground text-sm font-medium hover:opacity-90 transition-opacity"
					>
						Update role
					</Link>
					<Link
						to="/dashboard"
						className="inline-flex h-10 items-center px-4 rounded-md border text-sm font-medium hover:bg-accent transition-colors"
					>
						Back to my homes
					</Link>
				</div>
			</div>
		);
	}

	return (
		<div className="space-y-6">
			<div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
				<div>
					<h1 className="text-2xl font-bold tracking-tight">Responder triage</h1>
					<p className="text-sm text-muted-foreground mt-1">
						Opted-in and demo households ordered by shortest time until unsafe indoor temperature.
					</p>
				</div>
				<button
					type="button"
					onClick={load}
					disabled={loading}
					className="inline-flex items-center gap-1.5 h-9 px-3 rounded-md border bg-card text-xs font-medium hover:bg-accent disabled:opacity-50 self-start sm:self-auto"
				>
					<RefreshCw className={cn("h-3.5 w-3.5", loading && "animate-spin")} aria-hidden="true" />
					Refresh list
				</button>
			</div>

			{/* Summary KPIs */}
			<div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
				<div className="rounded-xl border bg-card p-4">
					<p className="text-xs font-medium text-muted-foreground">Monitored homes</p>
					<p className="text-2xl font-bold tabular-nums mt-1">{stats.total}</p>
				</div>
				<div className="rounded-xl border bg-card p-4">
					<p className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
						<AlertTriangle className="h-3.5 w-3.5 text-orange-600" aria-hidden="true" />
						High or critical risk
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
			</div>

			{/* Demo storm control */}
			<section className="rounded-xl border bg-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
				<div>
					<p className="text-sm font-semibold">Storm stress-test (demo households)</p>
					<p className="text-xs text-muted-foreground">
						Re-run all seeded demo homes under a severe cold front to observe urgency re-ranking.
					</p>
				</div>
				<div className="flex items-center gap-2 shrink-0">
					<label htmlFor="storm-temp" className="sr-only">
						Storm temperature (°C)
					</label>
					<div className="relative w-24">
						<input
							id="storm-temp"
							type="number"
							min={-50}
							max={10}
							step={1}
							value={stormTemp}
							onChange={(e) => setStormTemp(e.target.value)}
							className="flex h-9 w-full rounded-md border border-input bg-background pl-2.5 pr-7 text-base sm:text-sm tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
						/>
						<span className="pointer-events-none absolute inset-y-0 right-2 flex items-center text-xs text-muted-foreground">
							°C
						</span>
					</div>
					<button
						type="button"
						onClick={handleStormSim}
						disabled={runningStorm}
						className="inline-flex items-center gap-1.5 h-9 px-3 rounded-md bg-primary text-primary-foreground text-xs font-medium hover:opacity-90 disabled:opacity-50"
					>
						<CloudLightning className="h-3.5 w-3.5" aria-hidden="true" />
						{runningStorm ? "Simulating…" : "Simulate storm"}
					</button>
				</div>
			</section>

			{/* Triage table */}
			{loading ? (
				<div className="h-56 rounded-xl border bg-card/60 animate-pulse" />
			) : rows.length === 0 ? (
				<div className="rounded-xl border border-dashed bg-card p-10 text-center space-y-2">
					<p className="font-medium">No shared or demo households yet</p>
					<p className="text-sm text-muted-foreground">
						Homes appear here when residents opt in to share with responders or demo households
						are seeded.
					</p>
				</div>
			) : (
				<div className="rounded-xl border bg-card overflow-x-auto">
					<table className="w-full text-sm text-left">
						<thead className="border-b bg-muted/40 text-xs text-muted-foreground uppercase tracking-wide">
							<tr>
								<th className="px-4 py-3 font-medium">Household</th>
								<th className="px-4 py-3 font-medium">Risk</th>
								<th className="px-4 py-3 font-medium text-right">Time to danger</th>
								<th className="px-4 py-3 font-medium text-right">Outdoor</th>
								<th className="px-4 py-3 font-medium text-right">Occupants</th>
								<th className="px-4 py-3 font-medium">Insulation</th>
							</tr>
						</thead>
						<tbody className="divide-y">
							{rows.map((r) => (
								<tr key={r.id} className="hover:bg-muted/20">
									<td className="px-4 py-3 font-medium">
										<div>{r.label || "Opted-in home"}</div>
										{r.address_text && (
											<div className="text-xs text-muted-foreground font-normal">
												{r.address_text}
											</div>
										)}
									</td>
									<td className="px-4 py-3">
										{r.last_risk_level ? (
											<span
												className={cn(
													"inline-block text-[11px] font-semibold uppercase tracking-wide px-2 py-0.5 rounded-full border",
													RISK_BADGE[r.last_risk_level] ?? "",
												)}
											>
												{r.last_risk_level}
											</span>
										) : (
											<span className="text-xs text-muted-foreground">Not run</span>
										)}
									</td>
									<td className="px-4 py-3 text-right tabular-nums font-semibold">
										{r.last_hours_to_danger != null
											? Number(r.last_hours_to_danger) >= 999
												? "Safe"
												: `${Number(r.last_hours_to_danger).toFixed(1)} h`
											: "—"}
									</td>
									<td className="px-4 py-3 text-right tabular-nums text-muted-foreground">
										{r.last_outdoor_temp_c != null ? `${r.last_outdoor_temp_c} °C` : "—"}
									</td>
									<td className="px-4 py-3 text-right tabular-nums">
										{r.occupants}
										{r.vulnerable_count > 0 && (
											<span className="ml-1 text-xs font-medium text-red-700">
												({r.vulnerable_count} vuln.)
											</span>
										)}
									</td>
									<td className="px-4 py-3 capitalize text-muted-foreground">
										{r.insulation}
									</td>
								</tr>
							))}
						</tbody>
					</table>
				</div>
			)}
		</div>
	);
}
