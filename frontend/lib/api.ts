import "server-only";
import { API_ORIGIN, readAccessToken } from "./session";

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly code?: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

interface ApiErrorBody {
  message?: string;
  error?: string;
  code?: string;
}

/**
 * Calls the Express API from the Next server with the caller's access token.
 * Never runs in the browser, so the token stays in the httpOnly cookie.
 */
export async function apiFetch<T>(
  path: string,
  init: RequestInit & { auth?: boolean } = {},
): Promise<T> {
  const { auth = true, headers, ...rest } = init;

  const merged = new Headers(headers);
  merged.set("content-type", "application/json");
  if (auth) {
    const token = await readAccessToken();
    if (token) merged.set("authorization", `Bearer ${token}`);
  }

  const res = await fetch(`${API_ORIGIN}/api/v1${path}`, {
    ...rest,
    headers: merged,
    cache: "no-store",
  });

  if (!res.ok) {
    let body: ApiErrorBody = {};
    try {
      body = (await res.json()) as ApiErrorBody;
    } catch {
      // A non-JSON error body (a proxy 502, say) still gives us the status.
    }
    throw new ApiError(
      res.status,
      body.message ?? body.error ?? `Request failed with ${res.status}`,
      body.code,
    );
  }

  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}
