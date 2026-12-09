/**
 * Rule-based timed action plan generated from simulation results.
 * Kept deterministic and transparent (no LLM required for the core path).
 * An optional LLM layer can later rewrite the wording if desired.
 */

import type { ActionStep, InsulationTier } from "./types";

interface PlanContext {
	hoursToDanger: number;
	dangerThresholdC: number;
	hasVulnerable: boolean;
	insulation: InsulationTier;
	outdoorTempC: number;
}

export function buildActionPlan(ctx: PlanContext): ActionStep[] {
	const steps: ActionStep[] = [];
	const H = ctx.hoursToDanger;

	// Always immediate
	steps.push({
		atHour: 0,
		title: "Close off unused rooms",
		detail: "Shut doors to unused rooms and block gaps under doors with towels or rolled clothes. Heat only the room(s) people will stay in.",
		priority: "immediate",
	});

	steps.push({
		atHour: 0,
		title: "Gather in one warm room",
		detail: ctx.hasVulnerable
			? "Move infants, elderly, and anyone with medical needs into the smallest interior room away from exterior walls. Add layers of clothing and blankets immediately."
			: "Choose a small interior room. Layer clothing and use blankets. Body heat helps keep the space warmer.",
		priority: "immediate",
	});

	steps.push({
		atHour: 0,
		title: "Carbon monoxide safety",
		detail: "Never use generators, grills, or camp stoves indoors. Keep any fuel-burning devices outside and well away from windows. Install or check battery CO detectors if available.",
		priority: "critical",
	});

	if (H < 48) {
		steps.push({
			atHour: Math.min(1, H * 0.1),
			title: "Seal drafts",
			detail: "Cover windows with plastic sheeting, cardboard, or extra blankets. Stuff towels around exterior doors and outlets on outer walls.",
			priority: "immediate",
		});
	}

	if (ctx.insulation === "poor" || ctx.insulation === "average") {
		steps.push({
			atHour: 1,
			title: "Insulate yourself first",
			detail: "Put on multiple layers, hats, and dry socks. Share body heat if needed. Prioritise keeping the core (chest/abdomen) warm.",
			priority: "soon",
		});
	}

	if (H < 24) {
		steps.push({
			atHour: Math.max(2, Math.floor(H * 0.25)),
			title: "Conserve phone battery & power banks",
			detail: "Lower screen brightness, enable low-power mode, and charge only critical devices. Note the time you expect temperatures to become unsafe.",
			priority: "soon",
		});
	}

	if (H < 18 || ctx.hasVulnerable) {
		steps.push({
			atHour: Math.max(3, Math.floor(H * 0.4)),
			title: "Contact neighbours or responders",
			detail: ctx.hasVulnerable
				? "Tell a neighbour, family member, or local emergency services that vulnerable people are present and how many hours of safe temperature remain."
				: "Check on neighbours, especially those living alone. Share your estimated safe-time window.",
			priority: ctx.hasVulnerable ? "critical" : "soon",
		});
	}

	if (H < 12) {
		steps.push({
			atHour: Math.max(4, Math.floor(H * 0.55)),
			title: "Prepare to leave if needed",
			detail: "Pack essential medicines, warm clothes, identification, and a small bag. Identify the nearest warm public building, friend, or shelter.",
			priority: "later",
		});
	}

	if (H < 8 || (ctx.hasVulnerable && H < 14)) {
		steps.push({
			atHour: Math.max(1, Math.floor(H * 0.7)),
			title: "Consider evacuation",
			detail: `Indoor temperature is projected to reach ${ctx.dangerThresholdC} °C in roughly ${Math.round(H)} hours. If outdoor conditions are extreme or someone is already feeling unwell, leave for a warmer location before the house becomes unsafe.`,
			priority: "critical",
		});
	}

	// Sort by time then priority weight
	const priorityWeight: Record<ActionStep["priority"], number> = {
		critical: 0,
		immediate: 1,
		soon: 2,
		later: 3,
	};

	return steps.sort((a, b) => {
		if (a.atHour !== b.atHour) return a.atHour - b.atHour;
		return priorityWeight[a.priority] - priorityWeight[b.priority];
	});
}
