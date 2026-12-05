export const USER_ROLES = {
  SUPER_ADMIN: "super_admin",
  STAFF_VERIFIER: "staff_verifier",
  CUSTOMER: "customer",
} as const;

export type UserRole = (typeof USER_ROLES)[keyof typeof USER_ROLES];

export type AdminRole = typeof USER_ROLES.SUPER_ADMIN | typeof USER_ROLES.STAFF_VERIFIER;

export interface AdminUserDTO {
  _id: string;
  email: string;
  name: string;
  role: AdminRole;
  avatarUrl?: string | null;
  phone?: string | null;
  designation?: string | null;
  bio?: string | null;
  isActive: boolean;
  tokenVersion: number;
  lastLogin?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CustomerUserDTO {
  _id: string;
  email: string;
  name: string;
  phone: string;
  preferredLocale: "en" | "bn";
  marketingOptIn: boolean;
  isSuppressed: boolean;
  lastLogin?: string | null;
  createdAt: string;
  updatedAt: string;
}
