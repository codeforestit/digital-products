import React from "react";
import { redirect } from "next/navigation";
import type { AdminRole } from "@digital-product/shared";
import { serverFetch } from "@/lib/serverFetch";
import { AdminShell } from "@/components/admin/AdminShell";

interface AdminMeResponse {
  admin: {
    _id: string;
    name: string;
    email: string;
    role: AdminRole;
    avatarUrl?: string | null;
    designation?: string | null;
  };
}

export default async function ProtectedAdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  let admin: AdminMeResponse["admin"] | null = null;
  try {
    const res = await serverFetch<AdminMeResponse>("/api/v1/auth/admin/me");
    if (res.success) {
      admin = res.data.admin;
    }
  } catch {
    // Redirect on auth check failure
  }

  if (!admin) {
    redirect("/admin/login");
  }

  return <AdminShell admin={admin}>{children}</AdminShell>;
}
