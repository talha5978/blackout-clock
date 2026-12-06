import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { getCurrentUserFn } from "~/server/auth.functions";

export const Route = createFileRoute("/")({
	beforeLoad: async () => {
		const { user } = await getCurrentUserFn();
		if (user) {
			throw redirect({ to: "/feed" });
		}
	},
	component: HomePage,
});

function HomePage() {
	return (
		<div className="min-h-screen flex flex-col">
			<header className="border-b">
				<div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between">
					<span className="font-semibold tracking-tight text-lg">YourApp</span>
					<div className="flex items-center gap-3">
						<Link
							to="/login"
							className="text-sm font-medium text-muted-foreground hover:text-foreground transition"
						>
							Log in
						</Link>
						<Link
							to="/signup"
							className="text-sm font-medium bg-primary text-primary-foreground px-4 py-2 rounded-md hover:opacity-90 transition"
						>
							Get started
						</Link>
					</div>
				</div>
			</header>

			<main className="flex-1 flex items-center justify-center px-4">
				<div className="max-w-2xl text-center space-y-6">
					<h1 className="text-4xl sm:text-5xl font-bold tracking-tight">
						Full-stack template ready for production
					</h1>
					<p className="text-lg text-muted-foreground">
						TanStack Start · Typed server functions · Supabase · Service layer · Protected routes
						· shadcn-ready
					</p>
					<div className="flex items-center justify-center gap-4 pt-4">
						<Link
							to="/signup"
							className="inline-flex items-center justify-center rounded-md bg-primary text-primary-foreground px-6 py-3 text-sm font-medium hover:opacity-90 transition"
						>
							Create account
						</Link>
						<Link
							to="/login"
							className="inline-flex items-center justify-center rounded-md border px-6 py-3 text-sm font-medium hover:bg-accent transition"
						>
							Sign in
						</Link>
					</div>
				</div>
			</main>
		</div>
	);
}
