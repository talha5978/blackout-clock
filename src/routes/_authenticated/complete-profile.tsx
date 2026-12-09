import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { AuthService } from "~/services/auth.service.server";
import { BaseService } from "~/services/base.server.service";
import { ApiError } from "~/utils/errors/ApiError";

const profileSchema = z.object({
	full_name: z.string().min(2, "Name is required"),
	phone: z.string().max(30).optional(),
	role: z.enum(["household", "responder", "both"]),
});

type ProfileInput = z.infer<typeof profileSchema>;

const updateProfileFn = createServerFn({ method: "POST" })
	.validator((data: unknown) => profileSchema.parse(data))
	.handler(async ({ data }) => {
		const request = getRequest();
		const auth = new AuthService(request);
		const user = await auth.requireUser();

		const service = new BaseService(request);
		const { error } = await service.supabase
			.from("profiles")
			.update({
				full_name: data.full_name,
				phone: data.phone || null,
				role: data.role,
			})
			.eq("id", user.id);

		if (error) {
			throw new ApiError(error.message, 500);
		}

		return { success: true };
	});

export const Route = createFileRoute("/_authenticated/complete-profile")({
	component: CompleteProfilePage,
});

function CompleteProfilePage() {
	const navigate = useNavigate();
	const {
		register,
		handleSubmit,
		formState: { errors, isSubmitting },
	} = useForm<ProfileInput>({
		resolver: zodResolver(profileSchema),
		defaultValues: { role: "household" },
	});

	async function onSubmit(values: ProfileInput) {
		try {
			await updateProfileFn({ data: values });
			toast.success("Profile completed");
			navigate({ to: "/dashboard" });
		} catch (err: any) {
			toast.error(err?.message || "Failed to update profile");
		}
	}

	return (
		<div className="max-w-md mx-auto rounded-xl border bg-card p-6 sm:p-7 space-y-6">
			<div className="space-y-1.5">
				<h1 className="text-2xl font-bold tracking-tight">Complete your profile</h1>
				<p className="text-sm text-muted-foreground">
					A few details so we can personalise your emergency plan.
				</p>
			</div>

			<form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
				<div className="space-y-1.5">
					<label htmlFor="cp-full-name" className="block text-sm font-medium">
						Full name
					</label>
					<input
						id="cp-full-name"
						type="text"
						autoComplete="name"
						aria-invalid={errors.full_name ? "true" : undefined}
						className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-base sm:text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
						{...register("full_name")}
					/>
					{errors.full_name && (
						<p className="text-xs text-destructive" role="alert">
							{errors.full_name.message}
						</p>
					)}
				</div>

				<div className="space-y-1.5">
					<label htmlFor="cp-phone" className="block text-sm font-medium">
						Phone <span className="text-muted-foreground font-normal">(optional)</span>
					</label>
					<input
						id="cp-phone"
						type="tel"
						autoComplete="tel"
						className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-base sm:text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
						placeholder="+1 555 123 4567"
						{...register("phone")}
					/>
					{errors.phone && (
						<p className="text-xs text-destructive" role="alert">
							{errors.phone.message}
						</p>
					)}
				</div>

				<div className="space-y-1.5">
					<label htmlFor="cp-role" className="block text-sm font-medium">
						I am joining as
					</label>
					<select
						id="cp-role"
						className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-base sm:text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
						{...register("role")}
					>
						<option value="household">Household — protect my home</option>
						<option value="responder">Responder — help prioritise homes</option>
						<option value="both">Both</option>
					</select>
					{errors.role && (
						<p className="text-xs text-destructive" role="alert">
							{errors.role.message}
						</p>
					)}
				</div>

				<button
					type="submit"
					disabled={isSubmitting}
					className="w-full h-10 rounded-md bg-primary text-primary-foreground text-sm font-medium hover:opacity-90 disabled:opacity-50 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
				>
					{isSubmitting ? "Saving…" : "Save & continue"}
				</button>
			</form>
		</div>
	);
}
