/**
 * Placeholder database types.
 * Replace this file by running: pnpm gen-types
 * after linking your Supabase project.
 */

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export interface Database {
	public: {
		Tables: {
			profiles: {
				Row: {
					id: string;
					full_name: string | null;
					phone: string | null;
					blood_group: string | null;
					status: "active" | "blocked" | "suspended" | null;
					geo: unknown | null;
					last_donation_at: string | null;
					created_at: string;
					updated_at: string;
				};
				Insert: {
					id: string;
					full_name?: string | null;
					phone?: string | null;
					blood_group?: string | null;
					status?: "active" | "blocked" | "suspended" | null;
					geo?: unknown | null;
					last_donation_at?: string | null;
				};
				Update: {
					full_name?: string | null;
					phone?: string | null;
					blood_group?: string | null;
					status?: "active" | "blocked" | "suspended" | null;
					geo?: unknown | null;
					last_donation_at?: string | null;
				};
			};
			requests: {
				Row: {
					id: string;
					requester_id: string;
					blood_group: string;
					units_needed: number;
					units_fulfilled: number;
					urgency: "critical" | "high" | "medium" | "low";
					status: "open" | "fulfilled" | "cancelled" | "expired";
					hospital_id: string | null;
					notes: string | null;
					created_at: string;
					updated_at: string;
				};
				Insert: {
					id?: string;
					requester_id: string;
					blood_group: string;
					units_needed: number;
					units_fulfilled?: number;
					urgency: "critical" | "high" | "medium" | "low";
					status?: "open" | "fulfilled" | "cancelled" | "expired";
					hospital_id?: string | null;
					notes?: string | null;
				};
				Update: {
					blood_group?: string;
					units_needed?: number;
					units_fulfilled?: number;
					urgency?: "critical" | "high" | "medium" | "low";
					status?: "open" | "fulfilled" | "cancelled" | "expired";
					hospital_id?: string | null;
					notes?: string | null;
				};
			};
		};
		Views: Record<string, never>;
		Functions: Record<string, never>;
		Enums: Record<string, never>;
	};
}
