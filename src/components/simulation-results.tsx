import type { ThermalSimulationResult } from "~/lib/thermal";
import { cn } from "~/lib/utils";

const RISK_STYLES = {
	low: "bg-emerald-50 text-emerald-800 border-emerald-200",
	moderate: "bg-amber-50 text-amber-900 border-amber-200",
	high: "bg-orange-50 text-orange-900 border-orange-200",
	critical: "bg-red-50 text-red-900 border-red-200",
} as const;

const PRIORITY_DOT = {
	critical: "bg-red-500",
	immediate: "bg-orange-500",
	soon: "bg-amber-400",
	later: "bg-slate-300",
} as const;

function formatHours(h: number): string {
	if (!Number.isFinite(h) || h >= 999) return "48+";
	if (h < 1) return `${Math.round(h * 60)} min`;
	if (h < 10) return `${h.toFixed(1)} h`;
	return `${Math.round(h)} h`;
}

/** Simple SVG temperature curve — no chart library required */
function TempCurve({
	curve,
	dangerThresholdC,
	hoursToDanger,
}: {
	curve: ThermalSimulationResult["curve"];
	dangerThresholdC: number;
	hoursToDanger: number;
}) {
	if (!curve.length) return null;

	const width = 480;
	const height = 160;
	const pad = { t: 12, r: 12, b: 28, l: 36 };
	const innerW = width - pad.l - pad.r;
	const innerH = height - pad.t - pad.b;

	const temps = curve.map((p) => p.tempC);
	const minT = Math.min(...temps, dangerThresholdC) - 2;
	const maxT = Math.max(...temps) + 2;
	const maxH = curve[curve.length - 1]?.hour || 24;

	const x = (hour: number) => pad.l + (hour / maxH) * innerW;
	const y = (temp: number) => pad.t + ((maxT - temp) / (maxT - minT)) * innerH;

	const path = curve
		.map((p, i) => `${i === 0 ? "M" : "L"} ${x(p.hour).toFixed(1)} ${y(p.tempC).toFixed(1)}`)
		.join(" ");

	const dangerY = y(dangerThresholdC);
	const dangerX = Number.isFinite(hoursToDanger) ? x(Math.min(hoursToDanger, maxH)) : null;

	return (
		<svg
			viewBox={`0 0 ${width} ${height}`}
			className="w-full h-auto"
			role="img"
			aria-label="Indoor temperature over time"
		>
			{/* Danger line */}
			<line
				x1={pad.l}
				x2={width - pad.r}
				y1={dangerY}
				y2={dangerY}
				stroke="currentColor"
				strokeDasharray="4 3"
				className="text-red-400"
				strokeWidth={1}
			/>
			<text x={pad.l + 4} y={dangerY - 4} className="fill-red-500 text-[10px]">
				Danger {dangerThresholdC}°C
			</text>

			{/* Curve */}
			<path d={path} fill="none" stroke="currentColor" strokeWidth={2.5} className="text-sky-600" />

			{/* Danger marker */}
			{dangerX !== null && (
				<>
					<line
						x1={dangerX}
						x2={dangerX}
						y1={pad.t}
						y2={height - pad.b}
						stroke="currentColor"
						strokeDasharray="2 2"
						className="text-red-300"
						strokeWidth={1}
					/>
					<circle cx={dangerX} cy={dangerY} r={4} className="fill-red-500" />
				</>
			)}

			{/* Axis labels */}
			<text x={pad.l} y={height - 6} className="fill-muted-foreground text-[10px]">
				0 h
			</text>
			<text x={width - pad.r - 20} y={height - 6} className="fill-muted-foreground text-[10px]">
				{Math.round(maxH)} h
			</text>
		</svg>
	);
}

interface Props {
	result: ThermalSimulationResult;
	weatherSource?: "provided" | "open-meteo" | "fallback";
	className?: string;
}

export function SimulationResults({ result, weatherSource, className }: Props) {
	const hoursLabel = formatHours(result.hoursToDanger);
	const isCritical = result.riskLevel === "critical" || result.riskLevel === "high";

	return (
		<div className={cn("space-y-6", className)}>
			{/* Hero countdown */}
			<div
				className={cn(
					"rounded-xl border p-6 sm:p-8 text-center space-y-3",
					RISK_STYLES[result.riskLevel],
				)}
			>
				<p className="text-sm font-medium uppercase tracking-wide opacity-80">
					Time until home becomes unsafe
				</p>
				<p className="text-5xl sm:text-6xl font-bold tracking-tight tabular-nums">{hoursLabel}</p>
				<p className="text-sm opacity-90">
					Indoor temp reaches <span className="font-semibold">{result.dangerThresholdC} °C</span>
					{" · "}
					Outdoor {result.outdoorTempC} °C
					{weatherSource && weatherSource !== "provided" && (
						<span className="opacity-70">
							{" "}
							({weatherSource === "open-meteo" ? "live weather" : "fallback temp"})
						</span>
					)}
				</p>
				<span
					className={cn(
						"inline-flex items-center rounded-full border px-3 py-1 text-xs font-semibold uppercase tracking-wide",
						RISK_STYLES[result.riskLevel],
					)}
				>
					{result.riskLevel} risk
				</span>
			</div>

			{/* Temperature curve */}
			<div className="rounded-xl border bg-card p-4 sm:p-5 space-y-2">
				<h3 className="text-sm font-semibold">Indoor temperature drop</h3>
				<TempCurve
					curve={result.curve}
					dangerThresholdC={result.dangerThresholdC}
					hoursToDanger={result.hoursToDanger}
				/>
				<p className="text-xs text-muted-foreground">
					Based on Newton&apos;s law of cooling · k = {result.k} /h
				</p>
			</div>

			{/* Action plan */}
			<div className="rounded-xl border bg-card p-4 sm:p-5 space-y-4">
				<div className="flex items-center justify-between gap-2">
					<h3 className="text-sm font-semibold">Timed action plan</h3>
					{isCritical && <span className="text-xs font-medium text-red-600">Act now</span>}
				</div>
				<ol className="space-y-3">
					{result.actionPlan.map((step, idx) => (
						<li key={`${step.atHour}-${step.title}`} className="flex gap-3">
							<div className="flex flex-col items-center pt-1">
								<span
									className={cn(
										"h-2.5 w-2.5 rounded-full shrink-0",
										PRIORITY_DOT[step.priority],
									)}
								/>
								{idx < result.actionPlan.length - 1 && (
									<span className="w-px flex-1 bg-border mt-1" />
								)}
							</div>
							<div className="pb-3 min-w-0">
								<div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
									<span className="text-xs font-medium text-muted-foreground tabular-nums">
										{step.atHour === 0 ? "Now" : `+${formatHours(step.atHour)}`}
									</span>
									<span className="text-sm font-semibold">{step.title}</span>
								</div>
								<p className="text-sm text-muted-foreground mt-0.5 leading-relaxed">
									{step.detail}
								</p>
							</div>
						</li>
					))}
				</ol>
			</div>

			{/* Print hint */}
			<p className="text-center text-xs text-muted-foreground print:hidden">
				Tip: use your browser print dialog for a one-page plan.
			</p>
		</div>
	);
}
