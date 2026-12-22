import type { ZodError } from "zod";
import { safeId } from "./ids";

export type ActionState = {
  ok: boolean;
  error?: string;
  message?: string;
  fieldErrors?: Record<string, string>;
  /** Optional value the form may want (e.g. created id). */
  data?: Record<string, string>;
} | null;

/** What every action answers without a session: signed out in another tab, or the session ran out. */
export const SIGNED_OUT = "You are signed out. Sign in again in another tab, then come back and retry. Nothing here is lost.";

export function fail(error: string, fieldErrors?: Record<string, string>): ActionState {
  return { ok: false, error, fieldErrors };
}

export function succeed(message?: string, data?: Record<string, string>): ActionState {
  return { ok: true, message, data };
}

export function fromZod(err: ZodError): ActionState {
  const fieldErrors: Record<string, string> = {};
  for (const issue of err.issues) {
    const key = issue.path.join(".") || "_";
    if (!fieldErrors[key]) fieldErrors[key] = issue.message;
  }
  return { ok: false, error: "Please fix the highlighted fields.", fieldErrors };
}

export function str(fd: FormData, key: string) {
  const v = fd.get(key);
  return typeof v === "string" ? v.trim() : "";
}

export function optStr(fd: FormData, key: string) {
  const v = str(fd, key);
  return v.length ? v : null;
}

/**
 * A row id sent with a form. Empty stays empty (the action says what is missing); anything that is
 * not a real id becomes one that matches no row, because Postgres throws when a uuid column is
 * compared with "abc".
 */
export function idOf(fd: FormData, key: string) {
  const v = str(fd, key);
  return v ? safeId(v) : "";
}

export function strList(fd: FormData, key: string) {
  return fd.getAll(key).filter((v): v is string => typeof v === "string" && v.length > 0);
}
