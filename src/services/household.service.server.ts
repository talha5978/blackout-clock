import { BaseService } from "~/services/base.server.service";
import { AuthService } from "~/services/auth.service.server";
import { ApiError, type ServiceResult } from "~/utils/errors/ApiError";
import type { Database, Household } from "~/types/database";
import type { HouseholdInput, SimulateRequest } from "~/schemas/household";
import {
	simulateHouseholdThermal,
	type ThermalSimulationResult,
	type HouseholdThermalInput,
} from "~/lib/thermal";
import { fetchOutdoorTempC } from "~/lib/weather";

type HouseholdInsert = Database["public"]["Tables"]["households"]["Insert"];
type HouseholdUpdate = Database["public"]["Tables"]["households"]["Update"];

/** Shape returned by list-for-responders (includes urgency sort key). */
export type ResponderHousehold = Pick<
	Household,
	| "id"
	| "label"
	| "latitude"
	| "longitude"
	| "address_text"
	| "insulation"
	| "occupants"
	| "vulnerable_count"
	| "floor_area_m2"
	| "last_hours_to_danger"
	| "last_danger_threshold_c"
	| "last_risk_level"
	| "last_outdoor_temp_c"
	| "last_simulated_at"
	| "is_demo"
>;

export class HouseholdService extends BaseService {
	// -------------------------------------------------------------------------
	// CRUD
	// -------------------------------------------------------------------------

	async listMine(): Promise<ServiceResult<Household[]>> {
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

			return { data: (data ?? []) as Household[], error: null };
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

	/**
	 * List households that opted in (or demo rows) sorted by urgency
	 * (lowest hours_to_danger first). Used by the community map.
	 */
	async listForResponders(): Promise<ServiceResult<ResponderHousehold[]>> {
		try {
			const auth = new AuthService(this.request);
			const user = await auth.requireUser();

			// Soft role check — still allow if RLS permits; service adds clarity
			const { data: profile } = await this.supabase
				.from(this.PROFILES_TABLE)
				.select("role")
				.eq("id", user.id)
				.single();

			const role = (profile as { role?: string } | null)?.role;
			if (role && role !== "responder" && role !== "both") {
				return {
					data: null,
					error: new ApiError("Responder role required to view the community dashboard", 403),
				};
			}

			const { data, error } = await this.supabase
				.from(this.HOUSEHOLDS_TABLE)
				.select(
					`
					id, label, latitude, longitude, address_text,
					insulation, occupants, vulnerable_count, floor_area_m2,
					last_hours_to_danger, last_danger_threshold_c, last_risk_level,
					last_outdoor_temp_c, last_simulated_at, is_demo
				`,
				)
				.or("share_with_responders.eq.true,is_demo.eq.true")
				.order("last_hours_to_danger", { ascending: true, nullsFirst: false });

			if (error) {
				return { data: null, error: new ApiError(error.message, 500, [error]) };
			}

			return { data: (data ?? []) as ResponderHousehold[], error: null };
		} catch (err: any) {
			if (err instanceof ApiError) return { data: null, error: err };
			return {
				data: null,
				error: new ApiError(err.message || "Failed to load responder list", 500),
			};
		}
	}

	/**
	 * Apply a forced outdoor temperature to all demo (and optionally shared)
	 * households and re-run simulations. Powers the "Simulate Storm" button.
	 */
	async runStormSimulation(forcedOutdoorTempC: number): Promise<
		ServiceResult<{
			updated: number;
			results: Array<{
				id: string;
				label: string | null;
				hoursToDanger: number;
				riskLevel: string;
			}>;
		}>
	> {
		try {
			await new AuthService(this.request).requireUser();

			const { data: rows, error } = await this.supabase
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

			for (const h of households) {
				const thermal = simulateHouseholdThermal({
					floorAreaM2: Number(h.floor_area_m2),
					insulation: h.insulation as SimulateRequest["insulation"],
					occupants: h.occupants,
					vulnerableCount: h.vulnerable_count,
					floors: h.floors,
					outdoorTempC: forcedOutdoorTempC,
				});

				const hours = Number.isFinite(thermal.hoursToDanger) ? thermal.hoursToDanger : null;

				await this.supabase
					.from(this.HOUSEHOLDS_TABLE)
					.update({
						last_outdoor_temp_c: forcedOutdoorTempC,
						last_hours_to_danger: hours,
						last_danger_threshold_c: thermal.dangerThresholdC,
						last_risk_level: thermal.riskLevel,
						last_simulated_at: new Date().toISOString(),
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
				data: { updated: results.length, results },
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
