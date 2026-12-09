import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { createServerClient } from "@supabase/ssr";
import { getCookies, setCookie, setResponseHeader } from "@tanstack/react-start/server";
import type { Database } from "~/types/database";

const supabaseUrl = process.env.SUPABASE_URL!;
const supabasePublishableKey = process.env.SUPABASE_PUBLISHABLE_KEY!;

if (!supabaseUrl || !supabasePublishableKey) {
	throw new Error("Missing SUPABASE_URL or SUPABASE_PUBLISHABLE_KEY environment variables.");
}

/**
 * Server-only admin client using SUPABASE_SECRET_KEY for privileged demo/seed maintenance
 * after server-side auth + role checks have already passed.
 */
export function createSupabaseAdminClient(): SupabaseClient<Database> | null {
	const secretKey = process.env.SUPABASE_SECRET_KEY;
	if (!secretKey) return null;
	return createClient<Database>(supabaseUrl, secretKey, {
		auth: { autoRefreshToken: false, persistSession: false },
	});
}

export function createSupabaseClient(request: Request) {
	const headers = new Headers(request.headers);

	const supabase = createServerClient<Database>(supabaseUrl, supabasePublishableKey, {
		cookies: {
			getAll() {
				return Object.entries(getCookies()).map(([name, value]) => ({
					name,
					value,
				}));
			},
			setAll(cookies: any, headers: any) {
				cookies.forEach(({ name, value, options }: any) => {
					setCookie(name, value, options);
				});
				if (headers) {
					Object.entries(headers).forEach(([name, value]) => {
						setResponseHeader(name, value as any);
					});
				}
			},
		},
	});

	return { supabase: supabase as unknown as SupabaseClient<Database>, headers };
}

/**
 * Helper to merge service headers into a Response
 * (useful when returning redirects or JSON from server functions).
 */
export function withServiceHeaders(response: Response, serviceHeaders: Headers): Response {
	serviceHeaders.forEach((value, key) => {
		response.headers.append(key, value);
	});
	return response;
}
