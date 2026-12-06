import { createSupabaseClient } from "~/lib/supabase/supabase.server";

/**
 * Base class for every domain service.
 * Instantiated with the current Request so cookies / auth context are preserved.
 * Identical mental model to your React Router BaseService.
 */
export class BaseService {
	supabase: ReturnType<typeof createSupabaseClient>["supabase"];
	readonly request: Request;
	readonly headers: Headers;

	protected readonly PROFILES_TABLE = "profiles";
	protected readonly REQUESTS_TABLE = "requests";

	constructor(request: Request) {
		const { supabase, headers } = createSupabaseClient(request);
		this.supabase = supabase;
		this.request = request;
		this.headers = headers;
	}
}
