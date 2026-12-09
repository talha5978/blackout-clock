import { createFileRoute, Link, useNavigate, redirect } from "@tanstack/react-router";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { signupSchema, type SignupInput } from "~/schemas/auth";
import { signupWithPasswordFn, getCurrentUserFn } from "~/server/auth.functions";

export const Route = createFileRoute("/signup")({
	beforeLoad: async () => {
		const { user } = await getCurrentUserFn();
		if (user) throw redirect({ to: "/dashboard" });
	},
	component: SignupPage,
});

function SignupPage() {
	const navigate = useNavigate();

	const {
		register,
		handleSubmit,
		formState: { errors, isSubmitting },
	} = useForm<SignupInput>({
		resolver: zodResolver(signupSchema),
	});

	async function onSubmit(values: SignupInput) {
		try {
			await signupWithPasswordFn({ data: values });
			toast.success("Account created — check your email to verify");
			navigate({ to: "/dashboard" });
		} catch (err: any) {
			toast.error(err?.message || "Signup failed");
		}
	}

	return (
		<div className="min-h-screen flex items-center justify-center px-4">
			<div className="w-full max-w-sm space-y-8">
				<div className="text-center space-y-2">
					<h1 className="text-2xl font-bold tracking-tight">Create account</h1>
					<p className="text-sm text-muted-foreground">
						Already have an account?{" "}
						<Link to="/login" className="underline underline-offset-4 hover:text-foreground">
							Sign in
						</Link>
					</p>
				</div>

				<form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
					<div className="space-y-2">
						<label htmlFor="full_name" className="text-sm font-medium">
							Full name
						</label>
						<input
							id="full_name"
							type="text"
							className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
							placeholder="Jane Doe"
							{...register("full_name")}
						/>
					</div>

					<div className="space-y-2">
						<label htmlFor="email" className="text-sm font-medium">
							Email
						</label>
						<input
							id="email"
							type="email"
							autoComplete="email"
							className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
							placeholder="you@example.com"
							{...register("email")}
						/>
						{errors.email && <p className="text-xs text-destructive">{errors.email.message}</p>}
					</div>

					<div className="space-y-2">
						<label htmlFor="password" className="text-sm font-medium">
							Password
						</label>
						<input
							id="password"
							type="password"
							autoComplete="new-password"
							className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
							{...register("password")}
						/>
						{errors.password && (
							<p className="text-xs text-destructive">{errors.password.message}</p>
						)}
					</div>

					<button
						type="submit"
						disabled={isSubmitting}
						className="w-full h-10 rounded-md bg-primary text-primary-foreground text-sm font-medium hover:opacity-90 disabled:opacity-50 transition"
					>
						{isSubmitting ? "Creating…" : "Create account"}
					</button>
				</form>
			</div>
		</div>
	);
}
