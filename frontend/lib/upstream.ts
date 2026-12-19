import "server-only";
import { API_ORIGIN } from "./session";

export interface UpstreamResult {
  ok: boolean;
  status: number;
  body: Record<string, unknown>;
  /** Set when the API could not be reached at all, rather than refusing. */
  unreachable?: boolean;
}

/**
 * Calls the Express API and never throws. A refused connection is a normal
 * outcome here (the API may just not be running), so it comes back as a
 * result the caller can turn into a readable message instead of a 500.
 */
export async function callUpstream(
  path: string,
  init: RequestInit,
): Promise<UpstreamResult> {
  let response: Response;
  try {
    response = await fetch(`${API_ORIGIN}${path}`, init);
  } catch (cause) {
    console.error(`[upstream] ${API_ORIGIN}${path} unreachable:`, cause);
    return {
      ok: false,
      status: 502,
      unreachable: true,
      body: {
        message: `Cannot reach the API at ${API_ORIGIN}. Is the backend running on that port?`,
      },
    };
  }

  let body: Record<string, unknown> = {};
  try {
    body = (await response.json()) as Record<string, unknown>;
  } catch {
    // An empty or non-JSON body is fine; the status still tells us what happened.
  }

  if (!response.ok) {
    console.error(`[upstream] ${path} -> ${response.status}`, body);
  }

  return { ok: response.ok, status: response.status, body };
}
