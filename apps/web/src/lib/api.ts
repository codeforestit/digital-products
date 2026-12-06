import type { ApiResponse } from "@digital-product/shared";

export function getApiBaseUrl(): string {
  if (typeof window !== "undefined") {
    return "";
  }
  const fallbackBase =
    process.env.NODE_ENV === "production"
      ? `http://127.0.0.1:${process.env.PORT || 3000}`
      : "http://localhost:5000";
  return (
    process.env.API_INTERNAL_URL ||
    process.env.NEXT_PUBLIC_API_URL ||
    fallbackBase
  ).replace(/\/$/, "");
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit & { next?: { revalidate?: number } } = {}
): Promise<ApiResponse<T>> {
  const url = `${getApiBaseUrl()}${path}`;
  const res = await fetch(url, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
    credentials: "include",
  });

  const json = (await res.json()) as ApiResponse<T>;
  return json;
}
