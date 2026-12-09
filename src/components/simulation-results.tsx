import { useEffect, useId, useMemo, useState } from "react";
import { AlertTriangle, Check, Clock, Flame, Printer, ShieldCheck, ThermometerSnowflake } from "lucide-react";
import type { ThermalSimulationResult } from "~/lib/thermal";
import { cn } from "~/lib/utils";

const RISK_META = {
	low: {
		label: "Low risk",
		bar: "bg-emerald-600",
		badge: "bg-emerald-50 text-emerald-900 border-emerald-200",
		icon: ShieldCheck,
	},
	moderate: {
		label: "Moderate risk",
		bar: "bg-amber-500",
		badge: "bg-amber-50 text-amber-900 border-amber-200",
		icon: Clock,
	},
	high: {
		label: "High risk",
		bar: "bg-orange-600",
		badge: "bg-orange-50 text-orange-950 border-orange-200",
		icon: AlertTriangle,
	},
	critical: {
		label: "Critical risk",
		bar: "bg-red-600",
		badge: "bg-red-50 text-red-900 border-red-200",
		icon: Flame,
	},
} as const;

const PRIORITY_BADGE = {
	critical: { label: "Critical", cls: "bg-red-50 text-red-900 border-red-200" },
	immediate: { label: "Now", cls: "bg-orange-50 text-orange-950 border-orange-200" },
	soon: { label: "Soon", cls: "bg-amber-50 text-amber-900 border-amber-200" },
	later: { label: "Prepare", cls: "bg-muted text-muted-foreground border-border" },
} as const;

function formatHours(h: number): string {
	if (!Number.isFinite(h) || h >= 999) return "Safe";
	if (h < 1) return `${Math.round(h * 60)} min`;
	if (h < 10) return `${h.toFixed(1)} h`;
	return `${Math.round(h)} h`;
}

function formatClockTarget(hoursFromNow: number): string {
	const target = new Date(Date.now() + hoursFromNow * 3600_000);
	const now = new Date();
	const isSameDay =
		target.getFullYear() === now.getFullYear() &&
		target.getMonth() === now.getMonth() &&
		target.getDate() === now.getDate();

	const tomorrow = new Date(now);
	tomorrow.setDate(now.getDate() + 1);
	const isTomorrow =
		target.getFullYear() === tomorrow.getFullYear() &&
		target.getMonth() === tomorrow.getMonth() &&
		target.getDate() === tomorrow.getDate();

	const time = new Intl.DateTimeFormat(undefined, {
		hour: "2-digit",
		minute: "2-digit",
	}).format(target);

	if (isSameDay) return `Today at ${time}`;
	if (isTomorrow) return `Tomorrow at ${time}`;

	const day = new Intl.DateTimeFormat(undefined, {
		weekday: "short",
		hour: "2-digit",
		minute: "2-digit",
	}).format(target);
	return day;
}

function TempCurve({
	curve,
	dangerThresholdC,
	hoursToDanger,
	outdoorTempC,
}: {
	curve: ThermalSimulationResult["curve"];
	dangerThresholdC: number;
	hoursToDanger: number;
	outdoorTempC: number;
}) {
	const [hoverIdx, setHoverIdx] = useState<number | null>(null);
	const gradientId = useId();

	if (!curve.length) return null;

	const width = 520;
	const height = 200;
	const pad = { t: 16, r: 16, b: 30, l: 42 };
	const innerW = width - pad.l - pad.r;
	const innerH = height - pad.t - pad.b;

	const temps = curve.map((p) => p.tempC);
	const staysSafe = hoursToDanger >= 999 || outdoorTempC >= dangerThresholdC;
	const rawMin = staysSafe ? Math.min(...temps, outdoorTempC) : Math.min(...temps, dangerThresholdC);
	const minT = Math.floor(rawMin - 2);
	const maxT = Math.ceil(Math.max(...temps) + 2);
	const spanT = Math.max(4, maxT - minT);
	const maxH = curve[curve.length - 1]?.hour || 24;

	const x = (hour: number) => pad.l + (hour / maxH) * innerW;
	const y = (temp: number) => pad.t + ((maxT - temp) / spanT) * innerH;

	const linePath = curve
		.map((p, i) => `${i === 0 ? "M" : "L"} ${x(p.hour).toFixed(1)} ${y(p.tempC).toFixed(1)}`)
		.join(" ");

	const firstPt = curve[0];
	const lastPt = curve[curve.length - 1];
	const areaPath = `${linePath} L ${x(lastPt.hour).toFixed(1)} ${(pad.t + innerH).toFixed(1)} L ${x(firstPt.hour).toFixed(1)} ${(pad.t + innerH).toFixed(1)} Z`;

	const dangerY = y(dangerThresholdC);
	const showDangerLine = dangerThresholdC >= minT && dangerThresholdC <= maxT;
	const dangerX =
		!staysSafe && Number.isFinite(hoursToDanger) && hoursToDanger <= maxH ? x(hoursToDanger) : null;

	// Build 3 clean Y-axis ticks (top, middle, bottom)
	const midT = Math.round((minT + maxT) / 2);
	const yTicks = [maxT, midT, minT];

	// X-axis ticks (0, 1/3, 2/3, end)
	const xTicks = [0, Math.round(maxH / 3), Math.round((maxH * 2) / 3), Math.round(maxH)];

	const activePt = hoverIdx !== null ? curve[hoverIdx] : null;

	function handlePointerMove(e: React.PointerEvent<SVGSVGElement>) {
		const rect = e.currentTarget.getBoundingClientRect();
		const relX = ((e.clientX - rect.left) / rect.width) * width;
		const hourGuess = ((relX - pad.l) / innerW) * maxH;
		let closest = 0;
		let bestDist = Infinity;
		for (let i = 0; i < curve.length; i++) {
			const d = Math.abs(curve[i].hour - hourGuess);
			if (d < bestDist) {
				bestDist = d;
				closest = i;
			}
		}
		setHoverIdx(closest);
	}

	return (
		<div className="space-y-2">
			<div className="flex items-center justify-between gap-2 text-xs">
				<h3 className="text-sm font-semibold text-foreground">Indoor temperature projection</h3>
				<span className="tabular-nums text-muted-foreground min-h-[1rem]">
					{activePt ? (
						<>
							<span className="font-medium text-foreground">+{activePt.hour} h</span> →{" "}
							<span className="font-medium text-foreground">{activePt.tempC} °C</span>
						</>
					) : (
						"Hover curve for hourly readout"
					)}
				</span>
			</div>

			<svg
				viewBox={`0 0 ${width} ${height}`}
				className="w-full h-auto select-none touch-pan-y"
				role="img"
				aria-label="Projected indoor temperature curve over outage hours"
				onPointerMove={handlePointerMove}
				onPointerLeave={() => setHoverIdx(null)}
			>
				<defs>
					<linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
						<stop offset="0%" stopColor="var(--color-telemetry)" stopOpacity="0.18" />
						<stop offset="100%" stopColor="var(--color-telemetry)" stopOpacity="0.01" />
					</linearGradient>
				</defs>

				{/* Horizontal gridlines & Y ticks */}
				{yTicks.map((tick) => {
					const ty = y(tick);
					return (
						<g key={tick}>
							<line
								x1={pad.l}
								x2={width - pad.r}
								y1={ty}
								y2={ty}
								stroke="currentColor"
								className="text-border"
								strokeWidth={1}
							/>
							<text
								x={pad.l - 6}
								y={ty + 3}
								textAnchor="end"
								className="fill-muted-foreground text-[10px] tabular-nums"
							>
								{tick}°
							</text>
						</g>
					);
				})}

				{/* Area under curve */}
				<path d={areaPath} fill={`url(#${gradientId})`} />

				{/* Danger threshold line */}
				{showDangerLine && (
					<g>
						<line
							x1={pad.l}
							x2={width - pad.r}
							y1={dangerY}
							y2={dangerY}
							stroke="currentColor"
							strokeDasharray="4 3"
							className="text-red-500/80"
							strokeWidth={1.25}
						/>
						<text
							x={width - pad.r - 2}
							y={dangerY - 5}
							textAnchor="end"
							className="fill-red-600 text-[10px] font-medium tabular-nums"
						>
							Danger {dangerThresholdC} °C
						</text>
					</g>
				)}

				{/* Cooling curve */}
				<path
					d={linePath}
					fill="none"
					stroke="var(--color-telemetry)"
					strokeWidth={2.25}
					strokeLinejoin="round"
					strokeLinecap="round"
				/>

				{/* Danger intersection marker */}
				{dangerX !== null && (
					<g>
						<line
							x1={dangerX}
							x2={dangerX}
							y1={pad.t}
							y2={pad.t + innerH}
							stroke="currentColor"
							strokeDasharray="2 2"
							className="text-red-400"
							strokeWidth={1}
						/>
						<circle
							cx={dangerX}
							cy={dangerY}
							r={4.5}
							className="fill-red-600 stroke-background"
							strokeWidth={1.5}
						/>
					</g>
				)}

				{/* Hover scrubber */}
				{activePt && (
					<g>
						<line
							x1={x(activePt.hour)}
							x2={x(activePt.hour)}
							y1={pad.t}
							y2={pad.t + innerH}
							stroke="currentColor"
							className="text-foreground/30"
							strokeWidth={1}
						/>
						<circle
							cx={x(activePt.hour)}
							cy={y(activePt.tempC)}
							r={4.5}
							fill="var(--color-telemetry)"
							stroke="var(--color-card)"
							strokeWidth={2}
						/>
					</g>
				)}

				{/* X-axis hour labels */}
				{xTicks.map((hr, idx) => (
					<text
						key={`${hr}-${idx}`}
						x={x(hr)}
						y={height - 8}
						textAnchor={idx === 0 ? "start" : idx === xTicks.length - 1 ? "end" : "middle"}
						className="fill-muted-foreground text-[10px] tabular-nums"
					>
						{hr} h
					</text>
				))}
			</svg>
		</div>
	);
}

interface Props {
	result: ThermalSimulationResult;
	weatherSource?: "provided" | "open-meteo" | "fallback";
	locationLabel?: string | null;
	homeLabel?: string | null;
	isPreview?: boolean;
	className?: string;
}

export function SimulationResults({
	result,
	weatherSource,
	locationLabel,
	homeLabel,
	isPreview = false,
	className,
}: Props) {
	const [completedSteps, setCompletedSteps] = useState<Record<number, boolean>>({});

	// Reset checklist when switching to a different simulation
	useEffect(() => {
		setCompletedSteps({});
	}, [result]);

	const risk = RISK_META[result.riskLevel];
	const RiskIcon = risk.icon;
	const staysSafe = result.hoursToDanger >= 999 || result.outdoorTempC >= result.dangerThresholdC;
	const hoursLabel = formatHours(result.hoursToDanger);
	const clockTarget = useMemo(
		() => (staysSafe ? null : formatClockTarget(result.hoursToDanger)),
		[staysSafe, result.hoursToDanger],
	);

	const weatherBadge =
		weatherSource === "open-meteo"
			? locationLabel
				? `Live · ${locationLabel}`
				: "Live weather"
			: weatherSource === "fallback"
				? "Winter fallback temp"
				: "Custom scenario";

	function toggleStep(idx: number) {
		setCompletedSteps((prev) => ({ ...prev, [idx]: !prev[idx] }));
	}

	const doneCount = Object.values(completedSteps).filter(Boolean).length;

	return (
		<div className={cn("space-y-5", className)}>
			{/* Hero countdown card */}
			<section className="rounded-xl border bg-card overflow-hidden">
				<div className={cn("h-1.5 w-full", risk.bar)} aria-hidden="true" />
				<div className="p-5 sm:p-6 space-y-5">
					<div className="flex flex-wrap items-center justify-between gap-2">
						<div className="min-w-0">
							<p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
								{homeLabel ? `${homeLabel} · Safe window` : "Time until home becomes unsafe"}
							</p>
						</div>
						<div className="flex items-center gap-2">
							{isPreview && (
								<span className="text-xs text-muted-foreground border rounded-full px-2.5 py-0.5">
									Last saved run
								</span>
							)}
							<span
								className={cn(
									"inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold",
									risk.badge,
								)}
							>
								<RiskIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
								{risk.label}
							</span>
						</div>
					</div>

					<div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-2">
						<p className="text-5xl sm:text-6xl font-bold tracking-tight tabular-nums leading-none">
							{staysSafe ? "Stays safe" : hoursLabel}
						</p>
						{clockTarget && (
							<p className="text-sm text-muted-foreground tabular-nums">
								Reaches {result.dangerThresholdC} °C around{" "}
								<span className="font-semibold text-foreground">{clockTarget}</span>
							</p>
						)}
					</div>

					{staysSafe && (
						<p className="text-sm text-muted-foreground">
							Outdoor temperature ({result.outdoorTempC} °C) is at or above your{" "}
							{result.dangerThresholdC} °C threshold, so indoor temperature will not drop into
							the danger zone.
						</p>
					)}

					{/* Telemetry strip */}
					<dl className="grid grid-cols-3 gap-3 pt-4 border-t text-xs">
						<div>
							<dt className="text-muted-foreground flex items-center gap-1">
								<ThermometerSnowflake className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
								Outdoor
							</dt>
							<dd className="font-semibold text-sm tabular-nums mt-0.5">
								{result.outdoorTempC} °C
							</dd>
							<dd className="text-[11px] text-muted-foreground truncate">{weatherBadge}</dd>
						</div>
						<div>
							<dt className="text-muted-foreground">Indoor → Danger</dt>
							<dd className="font-semibold text-sm tabular-nums mt-0.5">
								{result.indoorStartC} °C → {result.dangerThresholdC} °C
							</dd>
							<dd className="text-[11px] text-muted-foreground">
								{result.dangerThresholdC > 10 ? "Vulnerable threshold" : "Standard threshold"}
							</dd>
						</div>
						<div>
							<dt className="text-muted-foreground">Cooling rate</dt>
							<dd className="font-semibold text-sm tabular-nums mt-0.5">{result.k} /h</dd>
							<dd className="text-[11px] text-muted-foreground">Newton decay k</dd>
						</div>
					</dl>
				</div>
			</section>

			{/* Temperature curve */}
			<section className="rounded-xl border bg-card p-5 space-y-2">
				<TempCurve
					curve={result.curve}
					dangerThresholdC={result.dangerThresholdC}
					hoursToDanger={result.hoursToDanger}
					outdoorTempC={result.outdoorTempC}
				/>
			</section>

			{/* Action plan */}
			<section className="rounded-xl border bg-card p-5 space-y-4">
				<div className="flex items-center justify-between gap-2">
					<div>
						<h3 className="text-sm font-semibold">Timed action plan</h3>
						<p className="text-xs text-muted-foreground tabular-nums mt-0.5">
							{doneCount} of {result.actionPlan.length} steps checked
						</p>
					</div>
					<button
						type="button"
						onClick={() => window.print()}
						className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-md border text-xs font-medium hover:bg-accent transition-colors print:hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
					>
						<Printer className="h-3.5 w-3.5" aria-hidden="true" />
						Print plan
					</button>
				</div>

				<ol className="divide-y">
					{result.actionPlan.map((step, idx) => {
						const checked = !!completedSteps[idx];
						const badge = PRIORITY_BADGE[step.priority];
						return (
							<li key={`${step.atHour}-${step.title}`} className="py-3 first:pt-0 last:pb-0">
								<label className="flex items-start gap-3 cursor-pointer group">
									<span className="pt-0.5 shrink-0">
										<input
											type="checkbox"
											checked={checked}
											onChange={() => toggleStep(idx)}
											className="peer sr-only"
										/>
										<span
											aria-hidden="true"
											className={cn(
												"flex h-5 w-5 items-center justify-center rounded border transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-ring peer-focus-visible:ring-offset-2",
												checked
													? "border-primary bg-primary text-primary-foreground"
													: "border-input bg-background group-hover:border-foreground/50",
											)}
										>
											{checked && <Check className="h-3.5 w-3.5" strokeWidth={2.5} />}
										</span>
									</span>
									<div className="min-w-0 flex-1 space-y-1">
										<div className="flex flex-wrap items-center gap-2">
											<span className="text-xs font-medium text-muted-foreground tabular-nums">
												{step.atHour === 0 ? "Now" : `+${formatHours(step.atHour)}`}
											</span>
											<span
												className={cn(
													"text-sm font-semibold",
													checked && "line-through text-muted-foreground",
												)}
											>
												{step.title}
											</span>
											<span
												className={cn(
													"text-[11px] font-medium px-1.5 py-0.5 rounded border leading-none",
													badge.cls,
												)}
											>
												{badge.label}
											</span>
										</div>
										<p
											className={cn(
												"text-sm leading-relaxed",
												checked
													? "text-muted-foreground/70"
													: "text-muted-foreground",
											)}
										>
											{step.detail}
										</p>
									</div>
								</label>
							</li>
						);
					})}
				</ol>
			</section>
		</div>
	);
}
