import { cookies } from "next/headers";
import type { ApiResponse } from "@digital-product/shared";

export async function serverFetch<T>(
  path: string,
  options: RequestInit = {}
): Promise<ApiResponse<T>> {
  const apiBase = (process.env.API_INTERNAL_URL || "http://localhost:5000").replace(/\/$/, "");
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
