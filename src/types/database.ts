export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
	// Allows to automatically instantiate createClient with right options
	// instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
	__InternalSupabase: {
		PostgrestVersion: "17.1";
	};
	public: {
		Tables: {
			households: {
				Row: {
					address_text: string | null;
					created_at: string;
					floor_area_m2: number;
					floors: number;
					id: string;
					insulation: string;
					is_demo: boolean;
					label: string | null;
					last_danger_threshold_c: number | null;
					last_hours_to_danger: number | null;
					last_outdoor_temp_c: number | null;
					last_risk_level: string | null;
					last_simulated_at: string | null;
					latitude: number | null;
					longitude: number | null;
					occupants: number;
					share_with_responders: boolean;
					updated_at: string;
					user_id: string | null;
					vulnerable_count: number;
				};
				ComputedFields: never;
				Insert: {
					address_text?: string | null;
					created_at?: string;
					floor_area_m2: number;
					floors?: number;
					id?: string;
					insulation: string;
					is_demo?: boolean;
					label?: string | null;
					last_danger_threshold_c?: number | null;
					last_hours_to_danger?: number | null;
					last_outdoor_temp_c?: number | null;
					last_risk_level?: string | null;
					last_simulated_at?: string | null;
					latitude?: number | null;
					longitude?: number | null;
					occupants?: number;
					share_with_responders?: boolean;
					updated_at?: string;
					user_id?: string | null;
					vulnerable_count?: number;
				};
				Update: {
					address_text?: string | null;
					created_at?: string;
					floor_area_m2?: number;
					floors?: number;
					id?: string;
					insulation?: string;
					is_demo?: boolean;
					label?: string | null;
					last_danger_threshold_c?: number | null;
					last_hours_to_danger?: number | null;
					last_outdoor_temp_c?: number | null;
					last_risk_level?: string | null;
					last_simulated_at?: string | null;
					latitude?: number | null;
					longitude?: number | null;
					occupants?: number;
					share_with_responders?: boolean;
					updated_at?: string;
					user_id?: string | null;
					vulnerable_count?: number;
				};
				Relationships: [
					{
						foreignKeyName: "households_user_id_fkey";
						columns: ["user_id"];
						isOneToOne: false;
						referencedRelation: "profiles";
						referencedColumns: ["id"];
					},
				];
			};
			profiles: {
				Row: {
					created_at: string;
					full_name: string | null;
					id: string;
					phone: string | null;
					role: string;
					updated_at: string;
				};
				ComputedFields: never;
				Insert: {
					created_at?: string;
					full_name?: string | null;
					id: string;
					phone?: string | null;
					role?: string;
					updated_at?: string;
				};
				Update: {
					created_at?: string;
					full_name?: string | null;
					id?: string;
					phone?: string | null;
					role?: string;
					updated_at?: string;
				};
				Relationships: [];
			};
			responder_dispatches: {
				Row: {
					household_id: string;
					notes: string | null;
					responder_id: string | null;
					responder_name: string | null;
					status: string;
					updated_at: string;
				};
				ComputedFields: never;
				Insert: {
					household_id: string;
					notes?: string | null;
					responder_id?: string | null;
					responder_name?: string | null;
					status?: string;
					updated_at?: string;
				};
				Update: {
					household_id?: string;
					notes?: string | null;
					responder_id?: string | null;
					responder_name?: string | null;
					status?: string;
					updated_at?: string;
				};
				Relationships: [
					{
						foreignKeyName: "responder_dispatches_household_id_fkey";
						columns: ["household_id"];
						isOneToOne: true;
						referencedRelation: "households";
						referencedColumns: ["id"];
					},
					{
						foreignKeyName: "responder_dispatches_responder_id_fkey";
						columns: ["responder_id"];
						isOneToOne: false;
						referencedRelation: "profiles";
						referencedColumns: ["id"];
					},
				];
			};
			simulation_runs: {
				Row: {
					created_at: string;
					danger_threshold_c: number | null;
					hours_to_danger: number | null;
					household_id: string;
					id: string;
					indoor_start_c: number;
					k_value: number | null;
					outdoor_temp_c: number;
					risk_level: string | null;
				};
				ComputedFields: never;
				Insert: {
					created_at?: string;
					danger_threshold_c?: number | null;
					hours_to_danger?: number | null;
					household_id: string;
					id?: string;
					indoor_start_c?: number;
					k_value?: number | null;
					outdoor_temp_c: number;
					risk_level?: string | null;
				};
				Update: {
					created_at?: string;
					danger_threshold_c?: number | null;
					hours_to_danger?: number | null;
					household_id?: string;
					id?: string;
					indoor_start_c?: number;
					k_value?: number | null;
					outdoor_temp_c?: number;
					risk_level?: string | null;
				};
				Relationships: [
					{
						foreignKeyName: "simulation_runs_household_id_fkey";
						columns: ["household_id"];
						isOneToOne: false;
						referencedRelation: "households";
						referencedColumns: ["id"];
					},
				];
			};
		};
		Views: {
			[_ in never]: never;
		};
		Functions: {
			[_ in never]: never;
		};
		Enums: {
			[_ in never]: never;
		};
		CompositeTypes: {
			[_ in never]: never;
		};
	};
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">];

export type Tables<
	DefaultSchemaTableNameOrOptions extends
		keyof (DefaultSchema["Tables"] & DefaultSchema["Views"]) | { schema: keyof DatabaseWithoutInternals },
	TableName extends (DefaultSchemaTableNameOrOptions extends {
		schema: keyof DatabaseWithoutInternals;
	}
		? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
				DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
		: never) = never,
> = DefaultSchemaTableNameOrOptions extends {
	schema: keyof DatabaseWithoutInternals;
}
	? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
			DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
			Row: infer R;
		}
		? R
		: never
	: DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
		? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
				Row: infer R;
			}
			? R
			: never
		: never;

export type TablesInsert<
	DefaultSchemaTableNameOrOptions extends
		keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
	TableName extends (DefaultSchemaTableNameOrOptions extends {
		schema: keyof DatabaseWithoutInternals;
	}
		? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
		: never) = never,
> = DefaultSchemaTableNameOrOptions extends {
	schema: keyof DatabaseWithoutInternals;
}
	? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
			Insert: infer I;
		}
		? I
		: never
	: DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
		? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
				Insert: infer I;
			}
			? I
			: never
		: never;

export type TablesUpdate<
	DefaultSchemaTableNameOrOptions extends
		keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
	TableName extends (DefaultSchemaTableNameOrOptions extends {
		schema: keyof DatabaseWithoutInternals;
	}
		? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
		: never) = never,
> = DefaultSchemaTableNameOrOptions extends {
	schema: keyof DatabaseWithoutInternals;
}
	? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
			Update: infer U;
		}
		? U
		: never
	: DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
		? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
				Update: infer U;
			}
			? U
			: never
		: never;

export type Enums<
	DefaultSchemaEnumNameOrOptions extends
		keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
	EnumName extends (DefaultSchemaEnumNameOrOptions extends {
		schema: keyof DatabaseWithoutInternals;
	}
		? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
		: never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
	schema: keyof DatabaseWithoutInternals;
}
	? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
	: DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
		? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
		: never;

export type CompositeTypes<
	PublicCompositeTypeNameOrOptions extends
		keyof DefaultSchema["CompositeTypes"] | { schema: keyof DatabaseWithoutInternals },
	CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
		schema: keyof DatabaseWithoutInternals;
	}
		? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
		: never) = never,
> = PublicCompositeTypeNameOrOptions extends {
	schema: keyof DatabaseWithoutInternals;
}
	? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
	: PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
		? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
		: never;

export const Constants = {
	public: {
		Enums: {},
	},
} as const;

export type Household = Tables<"households">;
export type Profile = Tables<"profiles">;
export type SimulationRun = Tables<"simulation_runs">;
export type ResponderDispatch = Tables<"responder_dispatches">;
