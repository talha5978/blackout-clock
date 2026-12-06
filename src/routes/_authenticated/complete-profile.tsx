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
	phone: z.string().min(10, "Valid phone required"),
	blood_group: z.enum(["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"]),
});

type ProfileInput = z.infer<typeof profileSchema>;

const updateProfileFn = createServerFn({ method: "POST" })
	.validator((data: unknown) => profileSchema.parse(data))
	.handler(async ({ data }) => {
		const request = getRequest();
		const auth = new AuthService(request);
		const user = await auth.requireUser();

		// Simple profile update — extend BaseService or create a ProfileService
		const service = new BaseService(request);
		const { error } = await service.supabase
			.from("profiles")
			.update({
				full_name: data.full_name,
				phone: data.phone,
				blood_group: data.blood_group,
				// geo would normally come from a map picker / browser geolocation
				geo: { type: "Point", coordinates: [0, 0] },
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
	});

	async function onSubmit(values: ProfileInput) {
		try {
			await updateProfileFn({ data: values });
			toast.success("Profile completed");
			navigate({ to: "/feed" });
		} catch (err: any) {
			toast.error(err?.message || "Failed to update profile");
		}
	}

	return (
		<div className="max-w-md mx-auto space-y-8">
			<div className="text-center space-y-2">
				<h1 className="text-2xl font-bold tracking-tight">Complete your profile</h1>
				<p className="text-sm text-muted-foreground">
					We need a few more details before you can continue.
				</p>
			</div>

			<form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
				<div className="space-y-2">
					<label className="text-sm font-medium">Full name</label>
					<input
						className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
						{...register("full_name")}
					/>
					{errors.full_name && (
						<p className="text-xs text-destructive">{errors.full_name.message}</p>
					)}
				</div>

				<div className="space-y-2">
					<label className="text-sm font-medium">Phone</label>
					<input
						className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
						placeholder="+92 300 1234567"
						{...register("phone")}
					/>
					{errors.phone && <p className="text-xs text-destructive">{errors.phone.message}</p>}
				</div>

				<div className="space-y-2">
					<label className="text-sm font-medium">Blood group</label>
					<select
						className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
						{...register("blood_group")}
					>
						<option value="">Select…</option>
						{["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"].map((g) => (
							<option key={g} value={g}>
								{g}
							</option>
						))}
					</select>
					{errors.blood_group && (
						<p className="text-xs text-destructive">{errors.blood_group.message}</p>
					)}
				</div>

				<button
					type="submit"
					disabled={isSubmitting}
					className="w-full h-10 rounded-md bg-primary text-primary-foreground text-sm font-medium hover:opacity-90 disabled:opacity-50 transition"
				>
					{isSubmitting ? "Saving…" : "Save & continue"}
				</button>
			</form>
		</div>
	);
}
