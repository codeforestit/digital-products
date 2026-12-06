import type { ApiResponse } from "@digital-product/shared";

export function getApiBaseUrl(): string {
  if (typeof window !== "undefined") {
    return "";
  }
  if (process.env.API_INTERNAL_URL) {
    return process.env.API_INTERNAL_URL.replace(/\/$/, "");
  }
  if (process.env.NODE_ENV !== "production") {
    return "http://localhost:5000";
  }
  return (
    process.env.NEXT_PUBLIC_APP_URL ||
    process.env.NEXT_PUBLIC_API_URL ||
    "https://digiperch.com"
  ).replace(/\/$/, "");
}

async function resolveRuntimeApiBaseUrl(): Promise<string> {
  if (typeof window !== "undefined") {
    return "";
  }
  if (process.env.API_INTERNAL_URL) {
    return process.env.API_INTERNAL_URL.replace(/\/$/, "");
  }
  if (process.env.NODE_ENV !== "production") {
    return "http://localhost:5000";
  }

  try {
    const { headers } = await import("next/headers");
    const h = await headers();
    const host = h.get("x-forwarded-host") || h.get("host");
    if (host) {
      const proto = (h.get("x-forwarded-proto") || "https").split(",")[0].trim();
      return `${proto}://${host}`.replace(/\/$/, "");
    }
  } catch {
    // Fallback outside request context (e.g. static generation)
  }

  return getApiBaseUrl();
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit & { next?: { revalidate?: number } } = {}
): Promise<ApiResponse<T>> {
  const baseUrl = await resolveRuntimeApiBaseUrl();
  const url = `${baseUrl}${path}`;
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
