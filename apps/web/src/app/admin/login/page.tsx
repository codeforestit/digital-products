"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/components/ui/toast";

export default function AdminLoginPage() {
  const router = useRouter();
  const { toast } = useToast();

  const [mode, setMode] = useState<"login" | "forgot">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      if (mode === "login") {
        const res = await fetch("/api/v1/auth/admin/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, password }),
        });
        const json = (await res.json()) as {
          success: boolean;
          data?: { admin: { role: string } };
          error?: { message: string };
        };
        if (json.success && json.data) {
          toast({ title: "Signed in successfully" });
          router.push(json.data.admin.role === "staff_verifier" ? "/admin/orders" : "/admin");
          router.refresh();
        } else {
          toast({ title: json.error?.message || "Invalid credentials", variant: "destructive" });
        }
      } else {
        const res = await fetch("/api/v1/auth/admin/forgot-password", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email }),
        });
        if (res.ok) {
          toast({ title: "If that email exists, a reset link has been sent." });
          setMode("login");
        }
      }
    } catch {
      toast({ title: "Network error", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-950 p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <div className="mx-auto mb-2 flex h-11 w-11 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
            <Lock className="h-5 w-5" />
          </div>
          <CardTitle className="text-xl">
            {mode === "login" ? "Admin & Staff Login" : "Reset Admin Password"}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@digitalstore.local"
              />
            </div>

            {mode === "login" && (
              <div className="space-y-1.5">
                <Label htmlFor="password">Password</Label>
                <Input
                  id="password"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>
            )}

            <Button
              type="submit"
              disabled={loading}
              className="w-full bg-emerald-600 hover:bg-emerald-700"
            >
              {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {mode === "login" ? "Sign In" : "Send Reset Link"}
            </Button>

            <button
              type="button"
              onClick={() => setMode(mode === "login" ? "forgot" : "login")}
              className="block w-full text-center text-xs font-medium text-slate-500 hover:text-slate-900"
            >
              {mode === "login" ? "Forgot password?" : "Back to login"}
            </button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
