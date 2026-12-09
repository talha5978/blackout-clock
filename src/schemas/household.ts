import { z } from "zod";

/** Insulation quality tiers used by the thermal model */
export const insulationSchema = z.enum(["poor", "average", "good", "excellent"]);

export type Insulation = z.infer<typeof insulationSchema>;

/** Risk levels returned by the simulator and stored on households */
export const riskLevelSchema = z.enum(["low", "moderate", "high", "critical"]);

export type RiskLevel = z.infer<typeof riskLevelSchema>;

/** User role inside the app */
export const userRoleSchema = z.enum(["household", "responder", "both"]);

export type UserRole = z.infer<typeof userRoleSchema>;

/**
 * Form / API input for creating or updating a household.
 * Matches the columns the thermal model + map need.
 */
export const householdInputSchema = z.object({
	label: z.string().max(80).optional().nullable(),
	floorAreaM2: z
		.number({ invalid_type_error: "Floor area is required" })
		.min(15, "Minimum 15 m²")
		.max(1000, "Maximum 1000 m²"),
	insulation: insulationSchema,
	floors: z.number().int().min(1).max(5).default(1),
	occupants: z.number().int().min(0).max(30).default(1),
	vulnerableCount: z.number().int().min(0).max(20).default(0),
	latitude: z.number().min(-90).max(90).optional().nullable(),
	longitude: z.number().min(-180).max(180).optional().nullable(),
	addressText: z.string().max(200).optional().nullable(),
	shareWithResponders: z.boolean().default(false),
});

export type HouseholdInput = z.infer<typeof householdInputSchema>;

/**
 * Schema used when running a one-off simulation from the client
 * (before the household is saved, or for anonymous / guest mode).
 */
export const simulateRequestSchema = z.object({
	floorAreaM2: z.number().min(15).max(1000),
	insulation: insulationSchema,
	floors: z.number().int().min(1).max(5).default(1),
	occupants: z.number().int().min(0).max(30).default(1),
	vulnerableCount: z.number().int().min(0).max(20).default(0),
	indoorTempC: z.number().min(-10).max(35).default(20).optional(),
	/** If omitted, server should fetch current weather for lat/lng or a default city */
	outdoorTempC: z.number().min(-50).max(40).optional(),
	latitude: z.number().min(-90).max(90).optional(),
	longitude: z.number().min(-180).max(180).optional(),
});

export type SimulateRequest = z.infer<typeof simulateRequestSchema>;

/** Profile update (role + display name) */
export const profileUpdateSchema = z.object({
	fullName: z.string().min(1).max(100).optional(),
	phone: z.string().max(30).optional().nullable(),
	role: userRoleSchema.optional(),
});

export type ProfileUpdate = z.infer<typeof profileUpdateSchema>;
