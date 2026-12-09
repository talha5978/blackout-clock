import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { HouseholdForm, type HouseholdFormValues } from "~/components/household-form";
import { SimulationResults } from "~/components/simulation-results";
import { simulateFn } from "~/server/household.functions";
import type { ThermalSimulationResult } from "~/lib/thermal";

export const Route = createFileRoute("/simulate")({
	component: SimulatePage,
});

function SimulatePage() {
	const [isSubmitting, setIsSubmitting] = useState(false);
	const [result, setResult] = useState<ThermalSimulationResult | null>(null);
	const [weatherSource, setWeatherSource] = useState<"provided" | "open-meteo" | "fallback" | undefined>();
	const [outdoorOverride, setOutdoorOverride] = useState<string>("-15");

	async function handleSubmit(values: HouseholdFormValues) {
		setIsSubmitting(true);
		setResult(null);
		try {
			const outdoor = outdoorOverride.trim() === "" ? undefined : Number(outdoorOverride);

			const data = await simulateFn({
				data: {
					floorAreaM2: values.floorAreaM2,
					insulation: values.insulation,
					floors: values.floors ?? 1,
					occupants: values.occupants ?? 1,
					vulnerableCount: values.vulnerableCount ?? 0,
					outdoorTempC: outdoor !== undefined && !Number.isNaN(outdoor) ? outdoor : undefined,
				},
			});

			if (!data?.result) {
				throw new Error("No simulation result returned");
			}

			setResult(data.result);
			setWeatherSource(data.weatherSource);
		} catch (err: any) {
			toast.error(err?.message || "Simulation failed");
		} finally {
			setIsSubmitting(false);
		}
	}

	return (
		<div className="min-h-screen flex flex-col bg-background">
			<header className="border-b">
				<div className="max-w-5xl mx-auto px-4 h-14 flex items-center justify-between">
					<Link to="/" className="font-semibold tracking-tight">
						Blackout Clock
					</Link>
					<div className="flex items-center gap-3 text-sm">
						<Link to="/login" className="text-muted-foreground hover:text-foreground transition">
							Log in
						</Link>
						<Link
							to="/signup"
							className="font-medium bg-primary text-primary-foreground px-3 py-1.5 rounded-md hover:opacity-90 transition"
						>
							Save your home
						</Link>
					</div>
				</div>
			</header>

			<main className="flex-1 max-w-5xl mx-auto w-full px-4 py-8 sm:py-10">
				<div className="mb-8 space-y-2">
					<h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
						How long is your home safe?
					</h1>
					<p className="text-muted-foreground max-w-2xl">
						Enter basic details about your home. We run a real thermal simulation (Newton&apos;s
						cooling model) against outdoor temperature and show a countdown to the danger point
						plus a timed action plan.
					</p>
				</div>

				<div className="grid lg:grid-cols-2 gap-8 lg:gap-10 items-start">
					{/* Form column */}
					<div className="rounded-xl border bg-card p-5 sm:p-6 space-y-5">
						<div className="space-y-2">
							<label className="text-sm font-medium">Outdoor temperature (°C)</label>
							<input
								type="number"
								step="0.5"
								value={outdoorOverride}
								onChange={(e) => setOutdoorOverride(e.target.value)}
								placeholder="Leave blank for live weather"
								className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
							/>
							<p className="text-xs text-muted-foreground">
								Default −15 °C for a harsh winter scenario. Clear the field to use live
								Open-Meteo weather.
							</p>
						</div>

						<HouseholdForm
							compact
							submitLabel="Run simulation"
							onSubmit={handleSubmit}
							isSubmitting={isSubmitting}
						/>
					</div>

					{/* Results column */}
					<div>
						{result ? (
							<SimulationResults result={result} weatherSource={weatherSource} />
						) : (
							<div className="rounded-xl border border-dashed bg-muted/30 p-8 text-center text-muted-foreground text-sm space-y-2">
								<p className="font-medium text-foreground">Results appear here</p>
								<p>
									Fill in your home details and run the simulation. Vulnerable people raise
									the danger threshold so the countdown is stricter.
								</p>
							</div>
						)}
					</div>
				</div>
			</main>
		</div>
	);
}
