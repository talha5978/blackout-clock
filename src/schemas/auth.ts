import { z } from "zod";

export const loginSchema = z.object({
	email: z.string().email("Valid email required"),
	password: z.string().min(6, "Password must be at least 6 characters"),
});

export const signupSchema = z.object({
	email: z.string().email("Valid email required"),
	password: z.string().min(6, "Password must be at least 6 characters"),
	full_name: z.string().min(2, "Name is required").optional(),
});

export type LoginInput = z.infer<typeof loginSchema>;
export type SignupInput = z.infer<typeof signupSchema>;
