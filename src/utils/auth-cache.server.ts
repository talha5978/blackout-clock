/**
 * Simple in-memory request-scoped cache for profile lookups.
 * Same idea as your original auth-cache.server.ts.
 * Keyed by the raw Cookie header.
 */

type CachedProfile = {
	user: any;
	profile: any;
	expiresAt: number;
};

const cache = new Map<string, CachedProfile>();

export function getCachedProfile(cookieHeader: string | null) {
	if (!cookieHeader) return null;
	const entry = cache.get(cookieHeader);
	if (!entry) return null;
	if (Date.now() > entry.expiresAt) {
		cache.delete(cookieHeader);
		return null;
	}
	return { user: entry.user, profile: entry.profile };
}

export function setCachedProfile(
	cookieHeader: string | null,
	data: { user: any; profile: any },
	ttlSeconds = 45,
) {
	if (!cookieHeader) return;
	cache.set(cookieHeader, {
		...data,
		expiresAt: Date.now() + ttlSeconds * 1000,
	});
}

export function clearCachedProfile(cookieHeader: string | null) {
	if (!cookieHeader) return;
	cache.delete(cookieHeader);
}
