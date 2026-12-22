export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
    this.name = "ApiError";
  }
}
export const apiUrl = (
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000"
)
  .trim()
  .replace(/\/+$/, "");

export async function api(
  path: string,
  role: "candidate" | "recruiter",
  options: RequestInit & { timeoutMs?: number } = {},
) {
  void role;
  const { timeoutMs = 30000, ...request } = options;
  const timeout = AbortSignal.timeout(timeoutMs);
  let response: Response;
  try {
    response = await fetch(apiUrl + path, {
      ...request,
      credentials: "include",
      signal: request.signal
        ? AbortSignal.any([request.signal, timeout])
        : timeout,
      headers: {
        ...(request.body instanceof FormData
          ? {}
          : { "Content-Type": "application/json" }),
        ...request.headers,
      },
      cache: "no-store",
    });
  } catch (error) {
    if (request.signal?.aborted) throw error;
    if (timeout.aborted) {
      throw new ApiError(
        "The interview service took too long to respond. Please try again.",
        408,
      );
    }
    throw new ApiError(
      "Cannot reach the interview service. Check your connection and try again.",
      503,
    );
  }
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new ApiError(
      typeof body.detail === "string"
        ? body.detail
        : Array.isArray(body.detail)
          ? body.detail
              .map((issue: { msg?: string }) =>
                String(issue.msg || "Invalid value"),
              )
              .join(". ")
          : "The request could not be completed.",
      response.status,
    );
  }
  if (response.status === 204) return null;
  try {
    return await response.json();
  } catch {
    throw new ApiError(
      "The interview service returned an unexpected response. Please try again.",
      502,
    );
  }
}
