import { createFileRoute, Link } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import {
	listMyHouseholdsFn,
	createHouseholdFn,
	simulateExistingFn,
	deleteHouseholdFn,
} from "~/server/household.functions";
import { HouseholdForm, type HouseholdFormValues } from "~/components/household-form";
import { SimulationResults } from "~/components/simulation-results";
import type { Database } from "~/types/database";
import type { ThermalSimulationResult } from "~/lib/thermal";
import { cn } from "~/lib/utils";

type Household = Database["public"]["Tables"]["households"]["Row"];

export const Route = createFileRoute("/_authenticated/dashboard")({
	component: DashboardPage,
});

const RISK_BADGE: Record<string, string> = {
	low: "bg-emerald-50 text-emerald-800 border-emerald-200",
	moderate: "bg-amber-50 text-amber-900 border-amber-200",
	high: "bg-orange-50 text-orange-900 border-orange-200",
	critical: "bg-red-50 text-red-900 border-red-200",
};

function DashboardPage() {
	const { profile } = Route.useRouteContext();
	const [households, setHouseholds] = useState<Household[]>([]);
	const [loading, setLoading] = useState(true);
	const [showForm, setShowForm] = useState(false);
	const [saving, setSaving] = useState(false);
	const [simResult, setSimResult] = useState<ThermalSimulationResult | null>(null);
	const [simWeather, setSimWeather] = useState<"provided" | "open-meteo" | "fallback">();
	const [simulatingId, setSimulatingId] = useState<string | null>(null);

	const load = useCallback(async () => {
		try {
			const { households: rows } = await listMyHouseholdsFn();
			setHouseholds(rows ?? []);
		} catch (err: any) {
			toast.error(err?.message || "Failed to load households");
		} finally {
			setLoading(false);
		}
	}, []);

	useEffect(() => {
		load();
	}, [load]);

	async function handleCreate(values: HouseholdFormValues) {
		setSaving(true);
		try {
			const { household } = await createHouseholdFn({ data: values });
			toast.success("Home saved");
			setShowForm(false);
			await load();
			if (household?.id) {
				await runSim(household.id);
			}
		} catch (err: any) {
			toast.error(err?.message || "Failed to save home");
		} finally {
			setSaving(false);
		}
	}

	async function runSim(id: string) {
		setSimulatingId(id);
		setSimResult(null);
		try {
			const data = await simulateExistingFn({
				data: { householdId: id, outdoorTempC: -15 },
			});
			if (data?.result) {
				setSimResult(data.result);
				setSimWeather(data.weatherSource);
			}
			await load();
		} catch (err: any) {
			toast.error(err?.message || "Simulation failed");
		} finally {
			setSimulatingId(null);
		}
	}

	async function handleDelete(id: string) {
		if (!confirm("Remove this home?")) return;
		try {
			await deleteHouseholdFn({ data: { id } });
			toast.success("Home removed");
			if (simResult) setSimResult(null);
			await load();
		} catch (err: any) {
			toast.error(err?.message || "Failed to delete");
		}
	}

	return (
		<div className="space-y-8">
			<div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
				<div>
					<h1 className="text-2xl font-bold tracking-tight">My home</h1>
					<p className="text-sm text-muted-foreground mt-1">
						Hi {profile?.full_name || "there"} — save your home details and run a thermal
						simulation anytime.
					</p>
				</div>
				<button
					type="button"
					onClick={() => setShowForm((v) => !v)}
					className="h-10 px-4 rounded-md bg-primary text-primary-foreground text-sm font-medium hover:opacity-90 transition shrink-0"
				>
					{showForm ? "Cancel" : "Add home"}
				</button>
			</div>

			{showForm && (
				<div className="rounded-xl border bg-card p-5 sm:p-6 max-w-lg">
					<h2 className="text-sm font-semibold mb-4">New home</h2>
					<HouseholdForm
						onSubmit={handleCreate}
						isSubmitting={saving}
						submitLabel="Save & simulate"
					/>
				</div>
			)}

			{loading ? (
				<p className="text-sm text-muted-foreground">Loading…</p>
			) : households.length === 0 && !showForm ? (
				<div className="rounded-xl border border-dashed p-10 text-center space-y-3">
					<p className="font-medium">No homes yet</p>
					<p className="text-sm text-muted-foreground max-w-sm mx-auto">
						Add your home once. We will remember insulation, size, and who lives there so you can
						re-run the simulation in one click during an outage.
					</p>
					<button
						type="button"
						onClick={() => setShowForm(true)}
						className="inline-flex h-10 px-4 items-center rounded-md bg-primary text-primary-foreground text-sm font-medium hover:opacity-90 transition"
					>
						Add your first home
					</button>
				</div>
			) : (
				<div className="grid lg:grid-cols-2 gap-8 items-start">
					<ul className="space-y-3">
						{households.map((h) => (
							<li key={h.id} className="rounded-xl border bg-card p-4 sm:p-5 space-y-3">
								<div className="flex items-start justify-between gap-2">
									<div>
										<p className="font-semibold">{h.label || "My home"}</p>
										<p className="text-xs text-muted-foreground mt-0.5">
											{h.floor_area_m2} m² · {h.insulation} insulation · {h.occupants}{" "}
											people
											{h.vulnerable_count > 0 && ` · ${h.vulnerable_count} vulnerable`}
										</p>
									</div>
									{h.last_risk_level && (
										<span
											className={cn(
												"text-[11px] font-semibold uppercase tracking-wide px-2 py-0.5 rounded-full border",
												RISK_BADGE[h.last_risk_level] ?? "",
											)}
										>
											{h.last_risk_level}
										</span>
									)}
								</div>

								{h.last_hours_to_danger != null && (
									<p className="text-sm">
										<span className="font-semibold tabular-nums">
											~{Math.round(Number(h.last_hours_to_danger))} h
										</span>{" "}
										<span className="text-muted-foreground">
											to danger
											{h.last_outdoor_temp_c != null &&
												` @ ${h.last_outdoor_temp_c} °C outdoor`}
										</span>
									</p>
								)}

								<div className="flex flex-wrap gap-2">
									<button
										type="button"
										disabled={simulatingId === h.id}
										onClick={() => runSim(h.id)}
										className="h-9 px-3 rounded-md bg-primary text-primary-foreground text-xs font-medium hover:opacity-90 disabled:opacity-50 transition"
									>
										{simulatingId === h.id ? "Running…" : "Simulate (−15 °C)"}
									</button>
									<button
										type="button"
										onClick={() => handleDelete(h.id)}
										className="h-9 px-3 rounded-md border text-xs font-medium hover:bg-accent transition"
									>
										Remove
									</button>
								</div>
							</li>
						))}
					</ul>

					<div>
						{simResult ? (
							<SimulationResults result={simResult} weatherSource={simWeather} />
						) : (
							<div className="rounded-xl border border-dashed bg-muted/30 p-8 text-center text-sm text-muted-foreground">
								Run a simulation on a home to see the countdown and action plan.
							</div>
						)}
					</div>
				</div>
			)}

			<div className="pt-4 border-t">
				<p className="text-sm text-muted-foreground">
					Want a quick trial without saving?{" "}
					<Link to="/simulate" className="underline underline-offset-2 hover:text-foreground">
						Open the public simulator
					</Link>
					.
				</p>
			</div>
		</div>
	);
}
