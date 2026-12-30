export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
  }
}
export async function api<T = void>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const url = path.startsWith("/api/public/") ? path : `/api/admin${path}`;
  const response = await fetch(url, {
    ...options,
    credentials: "same-origin",
    cache: "no-store",
  });
  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new ApiError(
      response.status,
      Array.isArray(data.message)
        ? data.message.join("；")
        : data.message || `HTTP ${response.status}`,
    );
  }
  return response.status === 204 ? (undefined as T) : response.json();
}
export function send<T = void>(
  path: string,
  method: "POST" | "PUT" | "DELETE",
  body?: unknown,
) {
  return api<T>(path, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body ?? {}),
  });
}
export type Tag = {
  id: string;
  code: string;
  group: string;
  labels: Record<string, string>;
};
export type ProductSummary = {
  id: string;
  brand: string | null;
  modelNumber: string;
  name: string | null;
  archivedAt: string | null;
};
export type WorkStatus = "draft" | "published" | "paused";
export const workStatuses = {
  draft: "draft",
  published: "published",
  paused: "paused",
} satisfies Record<WorkStatus, string>;
