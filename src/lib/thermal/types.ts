/**
 * Blackout Clock — Thermal simulation types
 * Pure domain types used by the Newton cooling model and action planner.
 */

export type InsulationTier = "poor" | "average" | "good" | "excellent";

export interface HouseholdThermalInput {
	/** Floor area in square metres (used as a proxy for size / thermal mass) */
	floorAreaM2: number;
	/** Qualitative insulation quality of the envelope */
	insulation: InsulationTier;
	/** Total number of people normally in the home */
	occupants: number;
	/** Number of vulnerable people (infants, elderly, medical conditions) */
	vulnerableCount: number;
	/** Indoor temperature at the moment power is lost (°C). Default 20. */
	indoorTempC?: number;
	/** Outdoor air temperature (°C). From weather API or storm scenario. */
	outdoorTempC: number;
	/** Optional: number of floors (affects surface-to-volume slightly) */
	floors?: number;
}

export interface TemperaturePoint {
	/** Hours since power loss */
	hour: number;
	/** Indoor temperature at that hour (°C) */
	tempC: number;
}

export type ActionPriority = "immediate" | "soon" | "later" | "critical";

export interface ActionStep {
	/** Hours after outage when this step should be done */
	atHour: number;
	/** Short title shown in the UI / printed plan */
	title: string;
	/** One or two sentences of concrete advice */
	detail: string;
	priority: ActionPriority;
}

export interface ThermalSimulationResult {
	/** Hours until the indoor temperature reaches the danger threshold */
	hoursToDanger: number;
	/** The temperature (°C) we treat as "danger" for this household */
	dangerThresholdC: number;
	/** Cooling rate constant k (1/hour) used by the model */
	k: number;
	/** Starting indoor temperature used */
	indoorStartC: number;
	/** Outdoor temperature used */
	outdoorTempC: number;
	/** Temperature trajectory for charting (0 … hoursToDanger + buffer) */
	curve: TemperaturePoint[];
	/** Timed, prioritised action plan derived from the numbers */
	actionPlan: ActionStep[];
	/** Human-readable summary of risk level */
	riskLevel: "low" | "moderate" | "high" | "critical";
	/** Short one-line summary for dashboards */
	summary: string;
}
