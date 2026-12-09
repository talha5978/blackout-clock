import { BaseService } from "~/services/base.server.service";
import { AuthService } from "~/services/auth.service.server";
import { createSupabaseAdminClient } from "~/lib/supabase/supabase.server";
import { ApiError, type ServiceResult } from "~/utils/errors/ApiError";
import type { Database, Household, ResponderDispatch } from "~/types/database";
import type { HouseholdInput, SimulateRequest } from "~/schemas/household";
import {
	simulateHouseholdThermal,
	type ThermalSimulationResult,
	type HouseholdThermalInput,
} from "~/lib/thermal";
import { DEFAULT_WEATHER_LOCATION, fetchOutdoorTempC } from "~/lib/weather";

type HouseholdInsert = Database["public"]["Tables"]["households"]["Insert"];
type HouseholdUpdate = Database["public"]["Tables"]["households"]["Update"];

export type DispatchStatus = "pending" | "en_route" | "contacted" | "evacuated";

export type HouseholdDispatchInfo = Pick<
	ResponderDispatch,
	"household_id" | "status" | "notes" | "responder_name" | "updated_at"
>;

export type HouseholdWithDispatch = Household & {
	dispatch?: HouseholdDispatchInfo | null;
};

/** Shape returned by list-for-responders (includes urgency sort key + dispatch state). */
export type ResponderHousehold = Pick<
	Household,
	| "id"
	| "label"
	| "latitude"
	| "longitude"
	| "address_text"
	| "insulation"
	| "floors"
	| "occupants"
	| "vulnerable_count"
	| "floor_area_m2"
	| "last_hours_to_danger"
	| "last_danger_threshold_c"
	| "last_risk_level"
	| "last_outdoor_temp_c"
	| "last_simulated_at"
	| "is_demo"
> & {
	dispatch?: HouseholdDispatchInfo | null;
};

const DEMO_TEMPLATES: Array<{
	label: string;
	street: string;
	floorAreaM2: number;
	insulation: SimulateRequest["insulation"];
	floors: number;
	occupants: number;
	vulnerableCount: number;
	dLat: number;
	dLng: number;
}> = [
	{
		label: "Maple St Duplex",
		street: "412 Maple St",
		floorAreaM2: 72,
		insulation: "poor",
		floors: 2,
		occupants: 3,
		vulnerableCount: 2,
		dLat: 0.012,
		dLng: -0.018,
	},
	{
		label: "Oakridge Senior Apt 2B",
		street: "88 Oakridge Ave",
		floorAreaM2: 54,
		insulation: "poor",
		floors: 1,
		occupants: 1,
		vulnerableCount: 1,
		dLat: -0.009,
		dLng: 0.014,
	},
	{
		label: "Cedar Lane Bungalow",
		street: "19 Cedar Ln",
		floorAreaM2: 95,
		insulation: "poor",
		floors: 1,
		occupants: 4,
		vulnerableCount: 1,
		dLat: 0.021,
		dLng: 0.008,
	},
	{
		label: "Riverview Townhouse",
		street: "305 River Rd",
		floorAreaM2: 118,
		insulation: "average",
		floors: 2,
		occupants: 3,
		vulnerableCount: 2,
		dLat: -0.017,
		dLng: -0.012,
	},
	{
		label: "Pinecrest Corner Home",
		street: "64 Pinecrest Dr",
		floorAreaM2: 68,
		insulation: "poor",
		floors: 1,
		occupants: 2,
		vulnerableCount: 0,
		dLat: 0.006,
		dLng: 0.026,
	},
	{
		label: "Elmwood Family House",
		street: "221 Elmwood Blvd",
		floorAreaM2: 140,
		insulation: "average",
		floors: 2,
		occupants: 5,
		vulnerableCount: 1,
		dLat: -0.024,
		dLng: 0.004,
	},
	{
		label: "Birch Terrace Unit 4",
		street: "14 Birch Terrace",
		floorAreaM2: 62,
		insulation: "average",
		floors: 1,
		occupants: 2,
		vulnerableCount: 2,
		dLat: 0.015,
		dLng: -0.005,
	},
	{
		label: "Spruce Ave Cottage",
		street: "97 Spruce Ave",
		floorAreaM2: 84,
		insulation: "poor",
		floors: 1,
		occupants: 1,
		vulnerableCount: 1,
		dLat: -0.005,
		dLng: -0.027,
	},
	{
		label: "Harborview Loft",
		street: "510 Harbor Way",
		floorAreaM2: 105,
		insulation: "good",
		floors: 1,
		occupants: 2,
		vulnerableCount: 1,
		dLat: 0.028,
		dLng: 0.019,
	},
	{
		label: "Lakeside Rowhouse",
		street: "73 Lakeside Ct",
		floorAreaM2: 128,
		insulation: "average",
		floors: 3,
		occupants: 4,
		vulnerableCount: 0,
		dLat: -0.013,
		dLng: 0.023,
	},
	{
		label: "Summit St Residence",
		street: "180 Summit St",
		floorAreaM2: 165,
		insulation: "good",
		floors: 2,
		occupants: 3,
		vulnerableCount: 0,
		dLat: 0.008,
		dLng: -0.031,
	},
	{
		label: "Willow Creek Home",
		street: "29 Willow Creek Rd",
		floorAreaM2: 110,
		insulation: "average",
		floors: 1,
		occupants: 2,
		vulnerableCount: 1,
		dLat: -0.028,
		dLng: -0.019,
	},
	{
		label: "Northgate Duplex",
		street: "402 Northgate Ave",
		floorAreaM2: 78,
		insulation: "poor",
		floors: 2,
		occupants: 2,
		vulnerableCount: 0,
		dLat: 0.031,
		dLng: -0.009,
	},
	{
		label: "Meadowbrook Passive",
		street: "11 Meadowbrook Pl",
		floorAreaM2: 190,
		insulation: "excellent",
		floors: 2,
		occupants: 4,
		vulnerableCount: 1,
		dLat: -0.004,
		dLng: 0.033,
	},
	{
		label: "Station St Walkup",
		street: "56 Station St",
		floorAreaM2: 58,
		insulation: "average",
		floors: 1,
		occupants: 1,
		vulnerableCount: 0,
		dLat: 0.019,
		dLng: 0.022,
	},
	{
		label: "Parkside Colonial",
		street: "145 Parkside Ave",
		floorAreaM2: 210,
		insulation: "good",
		floors: 2,
		occupants: 5,
		vulnerableCount: 0,
		dLat: -0.021,
		dLng: -0.002,
	},
	{
		label: "Ashwood Elderly Care",
		street: "33 Ashwood Ln",
		floorAreaM2: 92,
		insulation: "average",
		floors: 1,
		occupants: 3,
		vulnerableCount: 3,
		dLat: 0.003,
		dLng: 0.011,
	},
	{
		label: "Westfield Eco Home",
		street: "204 Westfield Dr",
		floorAreaM2: 155,
		insulation: "excellent",
		floors: 2,
		occupants: 2,
		vulnerableCount: 0,
		dLat: -0.011,
		dLng: -0.021,
	},
];

export class HouseholdService extends BaseService {
	// -------------------------------------------------------------------------
	// CRUD
	// -------------------------------------------------------------------------

	async listMine(): Promise<ServiceResult<HouseholdWithDispatch[]>> {
		try {
			const user = await new AuthService(this.request).requireUser();

			const { data, error } = await this.supabase
				.from(this.HOUSEHOLDS_TABLE)
				.select("*")
				.eq("user_id", user.id)
				.eq("is_demo", false)
				.order("created_at", { ascending: false });

			if (error) {
				return { data: null, error: new ApiError(error.message, 500, [error]) };
			}

			const rows = (data ?? []) as Household[];
			if (rows.length === 0) {
				return { data: [], error: null };
			}

			const ids = rows.map((r) => r.id);
			const { data: dispatches } = await this.supabase
				.from(this.DISPATCHES_TABLE)
				.select("household_id, status, notes, responder_name, updated_at")
				.in("household_id", ids);

			const dispatchMap = new Map<string, HouseholdDispatchInfo>();
			for (const d of (dispatches ?? []) as HouseholdDispatchInfo[]) {
				dispatchMap.set(d.household_id, d);
			}

			return {
				data: rows.map((h) => ({ ...h, dispatch: dispatchMap.get(h.id) ?? null })),
				error: null,
			};
		} catch (err: any) {
			if (err instanceof ApiError) return { data: null, error: err };
			return { data: null, error: new ApiError(err.message || "Failed to list households", 500) };
		}
	}

	async getById(id: string): Promise<ServiceResult<Household>> {
		try {
			const user = await new AuthService(this.request).requireUser();

			const { data, error } = await this.supabase
				.from(this.HOUSEHOLDS_TABLE)
				.select("*")
				.eq("id", id)
				.single();

			if (error || !data) {
				return {
					data: null,
					error: new ApiError(
						error?.message || "Household not found",
						404,
						error ? [error] : undefined,
					),
				};
			}

			const household = data as Household;

			// Owner or demo row is readable; responders use listForResponders
			if (household.user_id !== user.id && !household.is_demo) {
				return { data: null, error: new ApiError("Forbidden", 403) };
			}

			return { data: household, error: null };
		} catch (err: any) {
			if (err instanceof ApiError) return { data: null, error: err };
			return { data: null, error: new ApiError(err.message || "Failed to get household", 500) };
		}
	}

	async create(input: HouseholdInput): Promise<ServiceResult<Household>> {
		try {
			const user = await new AuthService(this.request).requireUser();

			const row: HouseholdInsert = {
				user_id: user.id,
				is_demo: false,
				label: input.label ?? null,
				floor_area_m2: input.floorAreaM2,
				insulation: input.insulation,
				floors: input.floors ?? 1,
				occupants: input.occupants ?? 1,
				vulnerable_count: input.vulnerableCount ?? 0,
				latitude: input.latitude ?? null,
				longitude: input.longitude ?? null,
				address_text: input.addressText ?? null,
				share_with_responders: input.shareWithResponders ?? false,
			};

			const { data, error } = await this.supabase
				.from(this.HOUSEHOLDS_TABLE)
				.insert(row)
				.select("*")
				.single();

			if (error || !data) {
				return {
					data: null,
					error: new ApiError(
						error?.message || "Failed to create household",
						400,
						error ? [error] : undefined,
					),
				};
			}

			return { data: data as Household, error: null };
		} catch (err: any) {
			if (err instanceof ApiError) return { data: null, error: err };
			return { data: null, error: new ApiError(err.message || "Failed to create household", 500) };
		}
	}

	async update(id: string, input: Partial<HouseholdInput>): Promise<ServiceResult<Household>> {
		try {
			const user = await new AuthService(this.request).requireUser();

			// Ensure ownership
			const existing = await this.getById(id);
			if (existing.error || !existing.data) {
				return { data: null, error: existing.error || new ApiError("Household not found", 404) };
			}
			if (existing.data.user_id !== user.id || existing.data.is_demo) {
				return { data: null, error: new ApiError("Forbidden", 403) };
			}

			const patch: HouseholdUpdate = {};
			if (input.label !== undefined) patch.label = input.label;
			if (input.floorAreaM2 !== undefined) patch.floor_area_m2 = input.floorAreaM2;
			if (input.insulation !== undefined) patch.insulation = input.insulation;
			if (input.floors !== undefined) patch.floors = input.floors;
			if (input.occupants !== undefined) patch.occupants = input.occupants;
			if (input.vulnerableCount !== undefined) patch.vulnerable_count = input.vulnerableCount;
			if (input.latitude !== undefined) patch.latitude = input.latitude;
			if (input.longitude !== undefined) patch.longitude = input.longitude;
			if (input.addressText !== undefined) patch.address_text = input.addressText;
			if (input.shareWithResponders !== undefined) {
				patch.share_with_responders = input.shareWithResponders;
			}

			const { data, error } = await this.supabase
				.from(this.HOUSEHOLDS_TABLE)
				.update(patch)
				.eq("id", id)
				.select("*")
				.single();

			if (error || !data) {
				return {
					data: null,
					error: new ApiError(
						error?.message || "Failed to update household",
						400,
						error ? [error] : undefined,
					),
				};
			}

			return { data: data as Household, error: null };
		} catch (err: any) {
			if (err instanceof ApiError) return { data: null, error: err };
			return { data: null, error: new ApiError(err.message || "Failed to update household", 500) };
		}
	}

	async remove(id: string): Promise<ServiceResult<boolean>> {
		try {
			const user = await new AuthService(this.request).requireUser();

			const existing = await this.getById(id);
			if (existing.error || !existing.data) {
				return { data: null, error: existing.error || new ApiError("Household not found", 404) };
			}
			if (existing.data.user_id !== user.id || existing.data.is_demo) {
				return { data: null, error: new ApiError("Forbidden", 403) };
			}

			const { error } = await this.supabase.from(this.HOUSEHOLDS_TABLE).delete().eq("id", id);

			if (error) {
				return { data: null, error: new ApiError(error.message, 500, [error]) };
			}

			return { data: true, error: null };
		} catch (err: any) {
			if (err instanceof ApiError) return { data: null, error: err };
			return { data: null, error: new ApiError(err.message || "Failed to delete household", 500) };
		}
	}

	// -------------------------------------------------------------------------
	// Simulation
	// -------------------------------------------------------------------------

	/**
	 * Run a thermal simulation.
	 * - Works for guests (no auth) when only thermal inputs are supplied.
	 * - When householdId is provided, requires ownership and caches the result.
	 * - Fetches live weather from Open-Meteo if outdoorTempC is omitted.
	 */
	async simulate(input: SimulateRequest & { householdId?: string }): Promise<
		ServiceResult<{
			result: ThermalSimulationResult;
			weatherSource: "provided" | "open-meteo" | "fallback";
			household?: Household;
		}>
	> {
		try {
			let outdoorTempC = input.outdoorTempC;
			let weatherSource: "provided" | "open-meteo" | "fallback" = "provided";

			if (outdoorTempC === undefined || outdoorTempC === null) {
				const weather = await fetchOutdoorTempC(input.latitude, input.longitude);
				outdoorTempC = weather.tempC;
				weatherSource = weather.source;
			}

			const thermalInput: HouseholdThermalInput = {
				floorAreaM2: input.floorAreaM2,
				insulation: input.insulation,
				occupants: input.occupants ?? 1,
				vulnerableCount: input.vulnerableCount ?? 0,
				indoorTempC: input.indoorTempC ?? 20,
				outdoorTempC,
				floors: input.floors ?? 1,
			};

			const result = simulateHouseholdThermal(thermalInput);

			// Optionally persist cache on an owned household
			let household: Household | undefined;
			if (input.householdId) {
				const user = await new AuthService(this.request).requireUser();
				const existing = await this.getById(input.householdId);
				if (existing.error || !existing.data) {
					return { data: null, error: existing.error || new ApiError("Household not found", 404) };
				}
				if (existing.data.user_id !== user.id) {
					return { data: null, error: new ApiError("Forbidden", 403) };
				}

				const cachePatch: HouseholdUpdate = {
					last_outdoor_temp_c: outdoorTempC,
					last_hours_to_danger: Number.isFinite(result.hoursToDanger) ? result.hoursToDanger : null,
					last_danger_threshold_c: result.dangerThresholdC,
					last_risk_level: result.riskLevel,
					last_simulated_at: new Date().toISOString(),
				};

				const { data: updated, error: updateError } = await this.supabase
					.from(this.HOUSEHOLDS_TABLE)
					.update(cachePatch)
					.eq("id", input.householdId)
					.select("*")
					.single();

				if (updateError) {
					// Simulation still succeeded; cache write is best-effort
					console.error("Failed to cache simulation result", updateError);
				} else {
					household = updated as Household;
				}

				// Optional history row
				await this.supabase.from(this.SIMULATION_RUNS_TABLE).insert({
					household_id: input.householdId,
					outdoor_temp_c: outdoorTempC,
					indoor_start_c: result.indoorStartC,
					hours_to_danger: Number.isFinite(result.hoursToDanger) ? result.hoursToDanger : null,
					danger_threshold_c: result.dangerThresholdC,
					risk_level: result.riskLevel,
					k_value: result.k,
				});
			}

			return {
				data: { result, weatherSource, household },
				error: null,
			};
		} catch (err: any) {
			if (err instanceof ApiError) return { data: null, error: err };
			return {
				data: null,
				error: new ApiError(err.message || "Simulation failed", 500),
			};
		}
	}

	/**
	 * Re-run simulation for an existing household (uses stored thermal inputs).
	 * Useful after weather changes or from the dashboard "Refresh" button.
	 */
	async simulateExisting(
		householdId: string,
		overrides?: { outdoorTempC?: number; indoorTempC?: number; latitude?: number; longitude?: number },
	): Promise<
		ServiceResult<{
			result: ThermalSimulationResult;
			weatherSource: "provided" | "open-meteo" | "fallback";
			household: Household;
		}>
	> {
		try {
			const existing = await this.getById(householdId);
			if (existing.error || !existing.data) {
				return { data: null, error: existing.error || new ApiError("Household not found", 404) };
			}

			const h = existing.data;
			const sim = await this.simulate({
				householdId,
				floorAreaM2: Number(h.floor_area_m2),
				insulation: h.insulation as SimulateRequest["insulation"],
				floors: h.floors,
				occupants: h.occupants,
				vulnerableCount: h.vulnerable_count,
				latitude: overrides?.latitude ?? h.latitude ?? undefined,
				longitude: overrides?.longitude ?? h.longitude ?? undefined,
				indoorTempC: overrides?.indoorTempC,
				outdoorTempC: overrides?.outdoorTempC,
			});

			if (sim.error || !sim.data) {
				return { data: null, error: sim.error || new ApiError("Simulation failed", 500) };
			}

			return {
				data: {
					result: sim.data.result,
					weatherSource: sim.data.weatherSource,
					household: sim.data.household ?? h,
				},
				error: null,
			};
		} catch (err: any) {
			if (err instanceof ApiError) return { data: null, error: err };
			return { data: null, error: new ApiError(err.message || "Simulation failed", 500) };
		}
	}

	// -------------------------------------------------------------------------
	// Responder dashboard
	// -------------------------------------------------------------------------

	private async requireResponder() {
		const auth = new AuthService(this.request);
		const user = await auth.requireUser();

		const { data: profile } = await this.supabase
			.from(this.PROFILES_TABLE)
			.select("role, full_name")
			.eq("id", user.id)
			.single();

		const role = (profile as { role?: string; full_name?: string | null } | null)?.role;
		if (role !== "responder" && role !== "both") {
			throw new ApiError("Responder role required to access community triage", 403);
		}

		return {
			user,
			role,
			fullName:
				(profile as { full_name?: string | null } | null)?.full_name || user.email || "Responder",
		};
	}

	/**
	 * List households that opted in (or demo rows) sorted by urgency
	 * (lowest hours_to_danger first), merged with responder dispatch state.
	 */
	async listForResponders(): Promise<ServiceResult<ResponderHousehold[]>> {
		try {
			await this.requireResponder();

			const { data, error } = await this.supabase
				.from(this.HOUSEHOLDS_TABLE)
				.select(
					`
					id, label, latitude, longitude, address_text,
					insulation, floors, occupants, vulnerable_count, floor_area_m2,
					last_hours_to_danger, last_danger_threshold_c, last_risk_level,
					last_outdoor_temp_c, last_simulated_at, is_demo
				`,
				)
				.or("share_with_responders.eq.true,is_demo.eq.true")
				.order("last_hours_to_danger", { ascending: true, nullsFirst: false });

			if (error) {
				return { data: null, error: new ApiError(error.message, 500, [error]) };
			}

			const rows = (data ?? []) as ResponderHousehold[];
			if (rows.length === 0) {
				return { data: [], error: null };
			}

			const ids = rows.map((r) => r.id);
			const { data: dispatches } = await this.supabase
				.from(this.DISPATCHES_TABLE)
				.select("household_id, status, notes, responder_name, updated_at")
				.in("household_id", ids);

			const dispatchMap = new Map<string, HouseholdDispatchInfo>();
			for (const d of (dispatches ?? []) as HouseholdDispatchInfo[]) {
				dispatchMap.set(d.household_id, d);
			}

			return {
				data: rows.map((h) => ({ ...h, dispatch: dispatchMap.get(h.id) ?? null })),
				error: null,
			};
		} catch (err: any) {
			if (err instanceof ApiError) return { data: null, error: err };
			return {
				data: null,
				error: new ApiError(err.message || "Failed to load responder list", 500),
			};
		}
	}

	/**
	 * Record or update responder dispatch / welfare-check status on a monitored household.
	 */
	async upsertDispatch(
		householdId: string,
		status: DispatchStatus,
		notes?: string | null,
	): Promise<ServiceResult<HouseholdDispatchInfo>> {
		try {
			const { user, fullName } = await this.requireResponder();

			const { data, error } = await this.supabase
				.from(this.DISPATCHES_TABLE)
				.upsert(
					{
						household_id: householdId,
						status,
						notes: notes?.trim() || null,
						responder_id: user.id,
						responder_name: fullName,
						updated_at: new Date().toISOString(),
					},
					{ onConflict: "household_id" },
				)
				.select("household_id, status, notes, responder_name, updated_at")
				.single();

			if (error || !data) {
				return {
					data: null,
					error: new ApiError(error?.message || "Failed to save dispatch status", 400),
				};
			}

			return { data: data as HouseholdDispatchInfo, error: null };
		} catch (err: any) {
			if (err instanceof ApiError) return { data: null, error: err };
			return {
				data: null,
				error: new ApiError(err.message || "Failed to save dispatch status", 500),
			};
		}
	}

	/**
	 * Seed 18 realistic demo households around the given coordinates (or default city)
	 * and simulate them immediately against live Open-Meteo weather.
	 */
	async seedDemoHouseholds(params?: {
		latitude?: number | null;
		longitude?: number | null;
		areaName?: string | null;
	}): Promise<ServiceResult<{ seeded: number; outdoorTempC: number; weatherSource: string }>> {
		try {
			await this.requireResponder();

			const admin = createSupabaseAdminClient();
			if (!admin) {
				return {
					data: null,
					error: new ApiError("Server secret key not configured for demo seeding", 500),
				};
			}

			const centerLat = params?.latitude ?? DEFAULT_WEATHER_LOCATION.latitude;
			const centerLng = params?.longitude ?? DEFAULT_WEATHER_LOCATION.longitude;
			const areaSuffix = params?.areaName ? `, ${params.areaName.split(",")[0]}` : "";

			const weather = await fetchOutdoorTempC(centerLat, centerLng);
			const now = new Date().toISOString();

			// Replace existing demo rows so re-centering on a new city stays clean
			await admin.from(this.HOUSEHOLDS_TABLE).delete().eq("is_demo", true);

			const inserts: HouseholdInsert[] = DEMO_TEMPLATES.map((tpl) => {
				const thermal = simulateHouseholdThermal({
					floorAreaM2: tpl.floorAreaM2,
					insulation: tpl.insulation,
					floors: tpl.floors,
					occupants: tpl.occupants,
					vulnerableCount: tpl.vulnerableCount,
					outdoorTempC: weather.tempC,
				});

				return {
					user_id: null,
					is_demo: true,
					share_with_responders: true,
					label: tpl.label,
					address_text: `${tpl.street}${areaSuffix}`,
					latitude: Math.round((centerLat + tpl.dLat) * 10000) / 10000,
					longitude: Math.round((centerLng + tpl.dLng) * 10000) / 10000,
					floor_area_m2: tpl.floorAreaM2,
					insulation: tpl.insulation,
					floors: tpl.floors,
					occupants: tpl.occupants,
					vulnerable_count: tpl.vulnerableCount,
					last_outdoor_temp_c: weather.tempC,
					last_hours_to_danger: Number.isFinite(thermal.hoursToDanger)
						? thermal.hoursToDanger
						: null,
					last_danger_threshold_c: thermal.dangerThresholdC,
					last_risk_level: thermal.riskLevel,
					last_simulated_at: now,
				};
			});

			const { error: insertError } = await admin.from(this.HOUSEHOLDS_TABLE).insert(inserts);
			if (insertError) {
				return {
					data: null,
					error: new ApiError(insertError.message, 500, [insertError]),
				};
			}

			return {
				data: {
					seeded: inserts.length,
					outdoorTempC: weather.tempC,
					weatherSource: weather.source,
				},
				error: null,
			};
		} catch (err: any) {
			if (err instanceof ApiError) return { data: null, error: err };
			return {
				data: null,
				error: new ApiError(err.message || "Failed to seed demo households", 500),
			};
		}
	}

	/**
	 * Apply either live Open-Meteo weather (when forcedOutdoorTempC is omitted) or a forced
	 * storm temperature to all demo households and re-run simulations.
	 */
	async runStormSimulation(
		forcedOutdoorTempC?: number,
		coords?: { latitude?: number | null; longitude?: number | null },
	): Promise<
		ServiceResult<{
			updated: number;
			outdoorTempC: number;
			results: Array<{
				id: string;
				label: string | null;
				hoursToDanger: number;
				riskLevel: string;
			}>;
		}>
	> {
		try {
			await this.requireResponder();

			const admin = createSupabaseAdminClient();
			const db = admin ?? this.supabase;

			let outdoorTempC = forcedOutdoorTempC;
			if (outdoorTempC === undefined || outdoorTempC === null) {
				const weather = await fetchOutdoorTempC(coords?.latitude, coords?.longitude);
				outdoorTempC = weather.tempC;
			}

			const { data: rows, error } = await db
				.from(this.HOUSEHOLDS_TABLE)
				.select("*")
				.eq("is_demo", true);

			if (error) {
				return { data: null, error: new ApiError(error.message, 500, [error]) };
			}

			const households = (rows ?? []) as Household[];
			const results: Array<{
				id: string;
				label: string | null;
				hoursToDanger: number;
				riskLevel: string;
			}> = [];
			const now = new Date().toISOString();

			for (const h of households) {
				const thermal = simulateHouseholdThermal({
					floorAreaM2: Number(h.floor_area_m2),
					insulation: h.insulation as SimulateRequest["insulation"],
					occupants: h.occupants,
					vulnerableCount: h.vulnerable_count,
					floors: h.floors,
					outdoorTempC,
				});

				const hours = Number.isFinite(thermal.hoursToDanger) ? thermal.hoursToDanger : null;

				await db
					.from(this.HOUSEHOLDS_TABLE)
					.update({
						last_outdoor_temp_c: outdoorTempC,
						last_hours_to_danger: hours,
						last_danger_threshold_c: thermal.dangerThresholdC,
						last_risk_level: thermal.riskLevel,
						last_simulated_at: now,
					})
					.eq("id", h.id);

				results.push({
					id: h.id,
					label: h.label,
					hoursToDanger: hours ?? 999,
					riskLevel: thermal.riskLevel,
				});
			}

			results.sort((a, b) => a.hoursToDanger - b.hoursToDanger);

			return {
				data: { updated: results.length, outdoorTempC, results },
				error: null,
			};
		} catch (err: any) {
			if (err instanceof ApiError) return { data: null, error: err };
			return {
				data: null,
				error: new ApiError(err.message || "Storm simulation failed", 500),
			};
		}
	}
}
