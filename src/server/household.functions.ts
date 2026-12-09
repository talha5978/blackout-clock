import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { HouseholdService } from "~/services/household.service.server";
import { householdInputSchema, simulateRequestSchema } from "~/schemas/household";
import { fetchOutdoorTempC, searchLocations } from "~/lib/weather";
import { ApiError } from "~/utils/errors/ApiError";
import { z } from "zod";

/**
 * Household + simulation server functions.
 * Mirror the auth.functions.ts pattern used by the template.
 */

// ---------------------------------------------------------------------------
// List / get
// ---------------------------------------------------------------------------

export const listMyHouseholdsFn = createServerFn({ method: "GET" }).handler(async () => {
	const request = getRequest();
	const service = new HouseholdService(request);
	const { data, error } = await service.listMine();

	if (error) {
		throw new ApiError(error.message, error.status);
	}

	return { households: data ?? [] };
});

export const getHouseholdFn = createServerFn({ method: "GET" })
	.validator((data: unknown) => z.object({ id: z.string().uuid() }).parse(data))
	.handler(async ({ data }) => {
		const request = getRequest();
		const service = new HouseholdService(request);
		const { data: household, error } = await service.getById(data.id);

		if (error) {
			throw new ApiError(error.message, error.status);
		}

		return { household };
	});

// ---------------------------------------------------------------------------
// Create / update / delete
// ---------------------------------------------------------------------------

export const createHouseholdFn = createServerFn({ method: "POST" })
	.validator((data: unknown) => householdInputSchema.parse(data))
	.handler(async ({ data }) => {
		const request = getRequest();
		const service = new HouseholdService(request);
		const { data: household, error } = await service.create(data);

		if (error) {
			throw new ApiError(error.message, error.status);
		}

		return { household };
	});

export const updateHouseholdFn = createServerFn({ method: "POST" })
	.validator((data: unknown) =>
		z
			.object({
				id: z.string().uuid(),
				patch: householdInputSchema.partial(),
			})
			.parse(data),
	)
	.handler(async ({ data }) => {
		const request = getRequest();
		const service = new HouseholdService(request);
		const { data: household, error } = await service.update(data.id, data.patch);

		if (error) {
			throw new ApiError(error.message, error.status);
		}

		return { household };
	});

export const deleteHouseholdFn = createServerFn({ method: "POST" })
	.validator((data: unknown) => z.object({ id: z.string().uuid() }).parse(data))
	.handler(async ({ data }) => {
		const request = getRequest();
		const service = new HouseholdService(request);
		const { data: ok, error } = await service.remove(data.id);

		if (error) {
			throw new ApiError(error.message, error.status);
		}

		return { success: ok };
	});

// ---------------------------------------------------------------------------
// Simulation
// ---------------------------------------------------------------------------

/**
 * Guest-friendly or authenticated simulation.
 * Pass householdId to also cache results on that household.
 */
export const simulateFn = createServerFn({ method: "POST" })
	.validator((data: unknown) =>
		simulateRequestSchema
			.extend({
				householdId: z.string().uuid().optional(),
			})
			.parse(data),
	)
	.handler(async ({ data }) => {
		const request = getRequest();
		const service = new HouseholdService(request);
		const { data: result, error } = await service.simulate(data);

		if (error) {
			throw new ApiError(error.message, error.status);
		}

		return result;
	});

/**
 * Re-simulate an existing household using its stored thermal inputs.
 * Optional outdoorTempC / indoorTempC / coordinates overrides.
 * When outdoorTempC is omitted, fetches live Open-Meteo weather.
 */
export const simulateExistingFn = createServerFn({ method: "POST" })
	.validator((data: unknown) =>
		z
			.object({
				householdId: z.string().uuid(),
				outdoorTempC: z.number().min(-50).max(40).optional(),
				indoorTempC: z.number().min(-10).max(35).optional(),
				latitude: z.number().min(-90).max(90).optional(),
				longitude: z.number().min(-180).max(180).optional(),
			})
			.parse(data),
	)
	.handler(async ({ data }) => {
		const request = getRequest();
		const service = new HouseholdService(request);
		const { data: result, error } = await service.simulateExisting(data.householdId, {
			outdoorTempC: data.outdoorTempC,
			indoorTempC: data.indoorTempC,
			latitude: data.latitude,
			longitude: data.longitude,
		});

		if (error) {
			throw new ApiError(error.message, error.status);
		}

		return result;
	});

// ---------------------------------------------------------------------------
// Live weather & geocoding
// ---------------------------------------------------------------------------

export const getLiveWeatherFn = createServerFn({ method: "GET" })
	.validator((data: unknown) =>
		z
			.object({
				latitude: z.number().min(-90).max(90).optional().nullable(),
				longitude: z.number().min(-180).max(180).optional().nullable(),
			})
			.optional()
			.parse(data),
	)
	.handler(async ({ data }) => {
		return fetchOutdoorTempC(data?.latitude, data?.longitude);
	});

export const searchLocationsFn = createServerFn({ method: "GET" })
	.validator((data: unknown) =>
		z
			.object({
				query: z.string().min(2).max(100),
			})
			.parse(data),
	)
	.handler(async ({ data }) => {
		const locations = await searchLocations(data.query);
		return { locations };
	});

// ---------------------------------------------------------------------------
// Responder dashboard
// ---------------------------------------------------------------------------

export const listResponderHouseholdsFn = createServerFn({ method: "GET" }).handler(async () => {
	const request = getRequest();
	const service = new HouseholdService(request);
	const { data, error } = await service.listForResponders();

	if (error) {
		throw new ApiError(error.message, error.status);
	}

	return { households: data ?? [] };
});

/**
 * "Simulate Storm" or "Apply Live Weather" — re-runs thermal simulation on all demo
 * households and returns the updated urgency ranking.
 */
export const runStormSimulationFn = createServerFn({ method: "POST" })
	.validator((data: unknown) =>
		z
			.object({
				/** Omit for live Open-Meteo weather; pass a number for a forced storm scenario. */
				outdoorTempC: z.number().min(-50).max(40).optional(),
				latitude: z.number().min(-90).max(90).optional().nullable(),
				longitude: z.number().min(-180).max(180).optional().nullable(),
			})
			.parse(data),
	)
	.handler(async ({ data }) => {
		const request = getRequest();
		const service = new HouseholdService(request);
		const { data: result, error } = await service.runStormSimulation(data.outdoorTempC, {
			latitude: data.latitude,
			longitude: data.longitude,
		});

		if (error) {
			throw new ApiError(error.message, error.status);
		}

		return result;
	});

export const seedDemoHouseholdsFn = createServerFn({ method: "POST" })
	.validator((data: unknown) =>
		z
			.object({
				latitude: z.number().min(-90).max(90).optional().nullable(),
				longitude: z.number().min(-180).max(180).optional().nullable(),
				areaName: z.string().max(120).optional().nullable(),
			})
			.optional()
			.parse(data),
	)
	.handler(async ({ data }) => {
		const request = getRequest();
		const service = new HouseholdService(request);
		const { data: result, error } = await service.seedDemoHouseholds(data);

		if (error) {
			throw new ApiError(error.message, error.status);
		}

		return result;
	});

export const upsertDispatchFn = createServerFn({ method: "POST" })
	.validator((data: unknown) =>
		z
			.object({
				householdId: z.string().uuid(),
				status: z.enum(["pending", "en_route", "contacted", "evacuated"]),
				notes: z.string().max(500).optional().nullable(),
			})
			.parse(data),
	)
	.handler(async ({ data }) => {
		const request = getRequest();
		const service = new HouseholdService(request);
		const { data: result, error } = await service.upsertDispatch(
			data.householdId,
			data.status,
			data.notes,
		);

		if (error) {
			throw new ApiError(error.message, error.status);
		}

		return { dispatch: result };
	});
