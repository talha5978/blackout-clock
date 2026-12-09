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
		<div className="min-h-screen flex flex-col bg-background">
			<header className="border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 sticky top-0 z-40">
				<div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
					<Link to="/" className="font-semibold tracking-tight text-base">
						Blackout Clock
					</Link>
					<div className="flex items-center gap-3 text-sm">
						<Link
							to="/simulate"
							className="font-medium text-muted-foreground hover:text-foreground transition-colors hidden sm:inline"
						>
							Quick simulator
						</Link>
						<Link
							to="/login"
							className="font-medium text-muted-foreground hover:text-foreground transition-colors"
						>
							Log in
						</Link>
						<Link
							to="/signup"
							className="font-medium bg-primary text-primary-foreground px-3.5 py-1.5 rounded-md hover:opacity-90 transition-opacity"
						>
							Get started
						</Link>
					</div>
				</div>
			</header>

			<main className="flex-1">
				<section className="max-w-6xl mx-auto px-4 sm:px-6 py-16 sm:py-24">
					<div className="max-w-2xl space-y-6">
						<p className="text-xs font-semibold uppercase tracking-wider text-telemetry">
							Winter outage thermal readiness
						</p>
						<h1 className="text-4xl sm:text-5xl font-bold tracking-tight leading-[1.1] [text-wrap:balance]">
							Know how many hours until your home becomes unsafe
						</h1>
						<p className="text-base sm:text-lg text-muted-foreground leading-relaxed [text-wrap:pretty]">
							During a winter power outage, every home cools at a different rate. Blackout Clock
							combines your home’s insulation, size, and occupants with live local weather to
							project a realistic countdown—and helps responders reach vulnerable households
							first.
						</p>
						<div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-2">
							<Link
								to="/simulate"
								className="inline-flex items-center justify-center rounded-md bg-primary text-primary-foreground px-6 h-11 text-sm font-semibold hover:opacity-90 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
							>
								Run a live simulation
							</Link>
							<Link
								to="/signup"
								className="inline-flex items-center justify-center rounded-md border bg-card px-6 h-11 text-sm font-medium hover:bg-accent transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
							>
								Create account &amp; save your home
							</Link>
						</div>
					</div>
				</section>

				<section className="border-t bg-card">
					<div className="max-w-6xl mx-auto px-4 sm:px-6 py-14 grid sm:grid-cols-3 gap-8">
						<div className="space-y-2">
							<h2 className="text-base font-semibold">Live weather + cooling physics</h2>
							<p className="text-sm text-muted-foreground leading-relaxed [text-wrap:pretty]">
								Uses Newton’s law of cooling with your floor area, insulation tier, and
								current Open-Meteo outdoor temperature—or test a severe storm scenario.
							</p>
						</div>
						<div className="space-y-2">
							<h2 className="text-base font-semibold">Timed emergency checklist</h2>
							<p className="text-sm text-muted-foreground leading-relaxed [text-wrap:pretty]">
								Concrete steps timed to your remaining safe hours: consolidate heat, check CO
								safety, alert neighbours, and know when to relocate.
							</p>
						</div>
						<div className="space-y-2">
							<h2 className="text-base font-semibold">Responder urgency triage</h2>
							<p className="text-sm text-muted-foreground leading-relaxed [text-wrap:pretty]">
								Opt-in households with infants, elderly, or medical needs raise their danger
								threshold automatically so responders can prioritise who cools fastest.
							</p>
						</div>
					</div>
				</section>
			</main>

			<footer className="border-t py-6">
				<div className="max-w-6xl mx-auto px-4 sm:px-6 text-center text-xs text-muted-foreground">
					Blackout Clock · Built for Hackstead Winterfest · Live weather via Open-Meteo
				</div>
			</footer>
		</div>
	);
}
