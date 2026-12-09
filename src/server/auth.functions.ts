import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { z } from "zod";
import { AuthService } from "~/services/auth.service.server";
import { BaseService } from "~/services/base.server.service";
import { loginSchema, signupSchema } from "~/schemas/auth";
import { userRoleSchema } from "~/schemas/household";
import { clearCachedProfile } from "~/utils/auth-cache.server";
import { ApiError } from "~/utils/errors/ApiError";

/**
 * Typed server functions — the TanStack Start equivalent of
 * your React Router loaders / actions for auth.
 */

export const getCurrentUserFn = createServerFn({ method: "GET" }).handler(async () => {
	const request = getRequest();
	const auth = new AuthService(request);
	const { data, error } = await auth.getCurrentProfile();

	if (error || !data) {
		return { user: null, profile: null };
	}

	return {
		user: data.user,
		profile: data.profile,
	};
});

export const loginWithPasswordFn = createServerFn({ method: "POST" })
	.validator((data: unknown) => loginSchema.parse(data))
	.handler(async ({ data }) => {
		const request = getRequest();
		const auth = new AuthService(request);
		const { data: result, error } = await auth.signInWithPassword(data);

		if (error) {
			throw new ApiError(error.message, error.status);
		}

		return { success: true, user: result?.user };
	});

export const signupWithPasswordFn = createServerFn({ method: "POST" })
	.validator((data: unknown) => signupSchema.parse(data))
	.handler(async ({ data }) => {
		const request = getRequest();
		const auth = new AuthService(request);
		const { email, password, full_name } = data;

		const { data: result, error } = await auth.signUpWithPassword({
			email,
			password,
			options: { data: { full_name } },
		});

		if (error) {
			throw new ApiError(error.message, error.status);
		}

		return { success: true, user: result?.user };
	});

export const logoutFn = createServerFn({ method: "POST" }).handler(async () => {
	const request = getRequest();
	const auth = new AuthService(request);
	await auth.signOut();
	return { success: true };
});

export const getGoogleAuthUrlFn = createServerFn({ method: "GET" })
	.validator((data: unknown) => {
		const parsed = data as { redirectTo?: string };
		return {
			redirectTo: parsed.redirectTo ?? `${process.env.VITE_APP_URL}/auth/callback`,
		};
	})
	.handler(async ({ data }) => {
		const request = getRequest();
		const auth = new AuthService(request);
		const { data: result, error } = await auth.signInWithGoogle(data.redirectTo);

		if (error || !result?.url) {
			throw new ApiError(error?.message || "Failed to start Google OAuth", 400);
		}

		return { url: result.url };
	});

export const updateMyRoleFn = createServerFn({ method: "POST" })
	.validator((data: unknown) =>
		z
			.object({
				role: userRoleSchema,
			})
			.parse(data),
	)
	.handler(async ({ data }) => {
		const request = getRequest();
		const auth = new AuthService(request);
		const user = await auth.requireUser();

		const service = new BaseService(request);
		const { error } = await service.supabase
			.from("profiles")
			.update({ role: data.role })
			.eq("id", user.id);

		if (error) {
			throw new ApiError(error.message, 500);
		}

		clearCachedProfile(request.headers.get("cookie"));
		return { success: true, role: data.role };
	});
