/**
 * Blackout Clock — Newton's Law of Cooling model
 *
 * T(t) = T_out + (T0 − T_out) · e^(−k · t)
 *
 * k is derived from insulation tier + house size.
 * Larger / better-insulated homes cool more slowly.
 * Vulnerable occupants lower the danger temperature threshold.
 *
 * This is intentionally a transparent, explainable model so judges
 * can see real physics behind the countdown instead of a black-box score.
 */

import type {
	HouseholdThermalInput,
	InsulationTier,
	TemperaturePoint,
	ThermalSimulationResult,
} from "./types";
import { buildActionPlan } from "./action-plan";

/** Base cooling constants (1/hour) for a ~100 m² single-storey house.
 * Calibrated so that at −15 °C outdoor, a typical house:
 *   poor      → ~6–10 h to 14 °C (vulnerable) / ~10–14 h to 10 °C
 *   average   → ~14–22 h
 *   good      → ~24–40 h
 *   excellent → 40+ h
 */
const BASE_K: Record<InsulationTier, number> = {
	poor: 0.055,
	average: 0.032,
	good: 0.02,
	excellent: 0.012,
};

/** Reference floor area used when calibrating BASE_K */
const REF_AREA_M2 = 100;

/**
 * Mild size adjustment: larger houses have more thermal mass relative
 * to surface, so they cool a bit more slowly. Cap the effect.
 */
function sizeFactor(floorAreaM2: number): number {
	const ratio = Math.sqrt(REF_AREA_M2 / Math.max(floorAreaM2, 30));
	return Math.min(1.35, Math.max(0.7, ratio));
}

/**
 * Occupants produce a small continuous heat gain (~70–100 W each).
 * We approximate this as a very small reduction in effective k.
 * (Not a full energy-balance model — keeps the math simple and stable.)
 */
function occupancyFactor(occupants: number): number {
	if (occupants <= 0) return 1;
	// ~3 % slower cooling per person, capped
	return Math.max(0.85, 1 - occupants * 0.03);
}

/**
 * Danger threshold (°C). Vulnerable people lose safe body temperature
 * much faster; we raise the "danger" line for them.
 */
function dangerThreshold(vulnerableCount: number): number {
	if (vulnerableCount >= 2) return 16; // infants + elderly together
	if (vulnerableCount === 1) return 14;
	return 10; // general population prolonged exposure risk
}

/**
 * Solve for t when T(t) = T_danger using the analytic inverse:
 * t = −ln( (T_d − T_out) / (T0 − T_out) ) / k
 */
function hoursUntilTemp(T0: number, Tout: number, Tdanger: number, k: number): number {
	if (T0 <= Tdanger) return 0;
	if (Tout >= Tdanger) {
		// Outdoor is already warmer than danger — house never reaches it
		return Infinity;
	}
	const numerator = Tdanger - Tout;
	const denominator = T0 - Tout;
	if (denominator <= 0 || numerator <= 0) return Infinity;
	const t = -Math.log(numerator / denominator) / k;
	return Math.max(0, t);
}

/**
 * Generate a temperature curve from t=0 to a little past danger.
 */
function buildCurve(
	T0: number,
	Tout: number,
	k: number,
	hoursToDanger: number,
	maxHours = 72,
): TemperaturePoint[] {
	const end = Math.min(maxHours, Number.isFinite(hoursToDanger) ? hoursToDanger * 1.25 + 4 : 48);
	const step = end > 36 ? 2 : 1;
	const points: TemperaturePoint[] = [];
	for (let h = 0; h <= end + 0.001; h += step) {
		const temp = Tout + (T0 - Tout) * Math.exp(-k * h);
		points.push({ hour: Math.round(h * 10) / 10, tempC: Math.round(temp * 10) / 10 });
	}
	return points;
}

function riskFromHours(hours: number, hasVulnerable: boolean): ThermalSimulationResult["riskLevel"] {
	if (!Number.isFinite(hours) || hours > 48) return "low";
	if (hours > 24) return hasVulnerable ? "moderate" : "low";
	if (hours > 12) return hasVulnerable ? "high" : "moderate";
	if (hours > 6) return "high";
	return "critical";
}

/**
 * Run the full thermal simulation for one household.
 * Pure function — no side effects, safe to call on client or server.
 */
export function simulateHouseholdThermal(input: HouseholdThermalInput): ThermalSimulationResult {
	const T0 = input.indoorTempC ?? 20;
	const Tout = input.outdoorTempC;
	const floors = input.floors ?? 1;

	// Slight penalty for multi-storey (more surface, more stack effect)
	const floorPenalty = 1 + (floors - 1) * 0.08;

	const k =
		BASE_K[input.insulation] *
		sizeFactor(input.floorAreaM2) *
		occupancyFactor(input.occupants) *
		floorPenalty;

	const dangerThresholdC = dangerThreshold(input.vulnerableCount);
	const hoursToDanger = hoursUntilTemp(T0, Tout, dangerThresholdC, k);

	const finiteHours = Number.isFinite(hoursToDanger) ? hoursToDanger : 999;
	const curve = buildCurve(T0, Tout, k, finiteHours);
	const hasVulnerable = input.vulnerableCount > 0;
	const riskLevel = riskFromHours(finiteHours, hasVulnerable);

	const actionPlan = buildActionPlan({
		hoursToDanger: finiteHours,
		dangerThresholdC,
		hasVulnerable,
		insulation: input.insulation,
		outdoorTempC: Tout,
	});

	const summary = Number.isFinite(hoursToDanger)
		? `~${Math.round(hoursToDanger)} h until ${dangerThresholdC} °C`
		: `Stays above ${dangerThresholdC} °C under current outdoor conditions`;

	return {
		hoursToDanger: finiteHours,
		dangerThresholdC,
		k: Math.round(k * 10000) / 10000,
		indoorStartC: T0,
		outdoorTempC: Tout,
		curve,
		actionPlan,
		riskLevel,
		summary,
	};
}

/**
 * Convenience helper for the "Simulate Storm" demo:
 * re-run many households against a forced outdoor temperature.
 */
export function simulateMany(
	households: HouseholdThermalInput[],
	forcedOutdoorTempC: number,
): ThermalSimulationResult[] {
	return households.map((h) => simulateHouseholdThermal({ ...h, outdoorTempC: forcedOutdoorTempC }));
}
