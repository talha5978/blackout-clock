import { createFileRoute, redirect } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { AuthService } from "~/services/auth.service.server";

/**
 * OAuth callback route.
 * Exchanges the code for a session then redirects into the app.
 */
const exchangeCodeFn = createServerFn({ method: "GET" })
	.validator((data: unknown) => {
		const d = data as { code?: string };
		if (!d.code) throw new Error("Missing code");
		return { code: d.code };
	})
	.handler(async ({ data }) => {
		const request = getRequest();
		const auth = new AuthService(request);
		const { error } = await auth.exchangeCodeForSession(data.code);
		if (error) throw error;
		return { success: true };
	});

export const Route = createFileRoute("/auth/callback")({
	beforeLoad: async ({ location }) => {
		const code = (location.search as any)?.code as string | undefined;

		if (!code) {
			throw redirect({ to: "/login" });
		}

		try {
			await exchangeCodeFn({ data: { code } });
			throw redirect({ to: "/dashboard" });
		} catch (err) {
			if (err && typeof err === "object" && "to" in err) throw err; // already a redirect
			throw redirect({ to: "/login" });
		}
	},
});
