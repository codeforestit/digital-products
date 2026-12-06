import { cookies, headers } from "next/headers";
import type { ApiResponse } from "@digital-product/shared";

async function resolveApiBaseUrl(): Promise<string> {
  if (process.env.API_INTERNAL_URL) {
    return process.env.API_INTERNAL_URL.replace(/\/$/, "");
  }

  if (process.env.NODE_ENV !== "production") {
    return "http://localhost:5000";
  }

  try {
    const h = await headers();
    const host = h.get("x-forwarded-host") || h.get("host");
    if (host) {
      const proto = (h.get("x-forwarded-proto") || "https").split(",")[0].trim();
      return `${proto}://${host}`.replace(/\/$/, "");
    }
  } catch {
    // Outside request context
  }

  return (
    process.env.NEXT_PUBLIC_APP_URL ||
    process.env.NEXT_PUBLIC_API_URL ||
    "https://digiperch.com"
  ).replace(/\/$/, "");
}

export async function serverFetch<T>(
  path: string,
  options: RequestInit = {}
): Promise<ApiResponse<T>> {
  const apiBase = await resolveApiBaseUrl();
  const cookieStore = await cookies();
  const cookieHeader = cookieStore
    .getAll()
    .map((c) => `${c.name}=${c.value}`)
    .join("; ");

  const res = await fetch(`${apiBase}${path}`, {
    ...options,
    cache: "no-store",
    headers: {
      "Content-Type": "application/json",
      ...(cookieHeader ? { Cookie: cookieHeader } : {}),
      ...(options.headers || {}),
    },
  });

  return (await res.json()) as ApiResponse<T>;
}
