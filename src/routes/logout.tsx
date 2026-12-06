import { createFileRoute, redirect } from "@tanstack/react-router";
import { logoutFn } from "~/server/auth.functions";

export const Route = createFileRoute("/logout")({
	beforeLoad: async () => {
		await logoutFn();
		throw redirect({ to: "/" });
	},
});
