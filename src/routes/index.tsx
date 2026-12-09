import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { getCurrentUserFn } from "~/server/auth.functions";

export const Route = createFileRoute("/")({
	beforeLoad: async () => {
		const { user } = await getCurrentUserFn();
		if (user) {
			throw redirect({ to: "/dashboard" });
		}
	},
	component: HomePage,
});

function HomePage() {
	return (
		<div className="min-h-screen flex flex-col">
			<header className="border-b">
				<div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between">
					<span className="font-semibold tracking-tight text-lg">Blackout Clock</span>
					<div className="flex items-center gap-3">
						<Link
							to="/simulate"
							className="text-sm font-medium text-muted-foreground hover:text-foreground transition hidden sm:inline"
						>
							Try simulation
						</Link>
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

			<main className="flex-1">
				<section className="max-w-6xl mx-auto px-4 py-16 sm:py-24">
					<div className="max-w-3xl mx-auto text-center space-y-6">
						<p className="text-sm font-medium text-sky-700 uppercase tracking-wide">
							Winter emergency services
						</p>
						<h1 className="text-4xl sm:text-5xl font-bold tracking-tight leading-tight">
							Know how many hours until your home becomes unsafe
						</h1>
						<p className="text-lg text-muted-foreground leading-relaxed">
							During a winter blackout, temperature drops at different rates for every house.
							Infants and elderly people are at risk sooner. Blackout Clock runs a real thermal
							simulation and shows a countdown — then helps responders prioritise who needs help
							first.
						</p>
						<div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
							<Link
								to="/simulate"
								className="inline-flex items-center justify-center rounded-md bg-primary text-primary-foreground px-6 py-3 text-sm font-semibold hover:opacity-90 transition w-full sm:w-auto"
							>
								Run a free simulation
							</Link>
							<Link
								to="/signup"
								className="inline-flex items-center justify-center rounded-md border px-6 py-3 text-sm font-medium hover:bg-accent transition w-full sm:w-auto"
							>
								Create account & save your home
							</Link>
						</div>
					</div>
				</section>

				<section className="border-t bg-muted/40">
					<div className="max-w-6xl mx-auto px-4 py-14 grid sm:grid-cols-3 gap-8">
						<div className="space-y-2">
							<h3 className="font-semibold">Real physics, not a checklist</h3>
							<p className="text-sm text-muted-foreground leading-relaxed">
								Newton&apos;s law of cooling with insulation, size, and occupancy. Vulnerable
								people raise the danger threshold automatically.
							</p>
						</div>
						<div className="space-y-2">
							<h3 className="font-semibold">Timed action plan</h3>
							<p className="text-sm text-muted-foreground leading-relaxed">
								Close off rooms, consolidate heat, CO safety, when to call for help, and when
								to leave — timed to your countdown.
							</p>
						</div>
						<div className="space-y-2">
							<h3 className="font-semibold">Responder dashboard</h3>
							<p className="text-sm text-muted-foreground leading-relaxed">
								Opt-in map and list sorted by time-to-danger so help goes to the most urgent
								households first.
							</p>
						</div>
					</div>
				</section>
			</main>

			<footer className="border-t py-6">
				<div className="max-w-6xl mx-auto px-4 text-center text-xs text-muted-foreground">
					Blackout Clock · Built for Hackstead Winterfest · Theme: Winter Emergency Services
				</div>
			</footer>
		</div>
	);
}
