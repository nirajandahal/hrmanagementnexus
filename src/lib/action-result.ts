import { ZodError } from "zod";
import { AuthError, ForbiddenError } from "@/modules/auth/rbac";

export type ActionResult<T = void> =
  | { success: true; data: T; message?: string }
  | { success: false; error: string };

export function actionSuccess<T>(data: T, message?: string): ActionResult<T> {
  return { success: true, data, message };
}

export function actionError<T = never>(error: unknown): ActionResult<T> {
  if (error instanceof ZodError) {
    const firstIssue = error.issues[0];
    return {
      success: false,
      error: firstIssue ? `${firstIssue.path.join(".") || "Field"}: ${firstIssue.message}` : "Invalid input.",
    };
  }
  if (error instanceof AuthError || error instanceof ForbiddenError) {
    return { success: false, error: error.message };
  }
  if (error instanceof Error) {
    return { success: false, error: error.message };
  }
  return { success: false, error: "An unexpected error occurred." };
}
