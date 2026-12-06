/**
 * Consistent error shape used across all services.
 * Mirrors the pattern from your React Router codebase.
 */
export class ApiError extends Error {
	status: number;
	details?: unknown[];

	constructor(message: string, status = 500, details?: unknown[]) {
		super(message);
		this.name = "ApiError";
		this.status = status;
		this.details = details;
	}

	toJSON() {
		return {
			name: this.name,
			message: this.message,
			status: this.status,
			details: this.details,
		};
	}
}

export type ServiceResult<T> = {
	data: T | null;
	error: ApiError | null;
};
