"use client";

import React, { useEffect, useState, useCallback } from "react";
import type { AdminUserDTO } from "@digital-product/shared";
import { Pencil, Plus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useToast } from "@/components/ui/toast";

export default function AdminStaffPage() {
  const { toast } = useToast();
  const [staff, setStaff] = useState<AdminUserDTO[]>([]);
  const [open, setOpen] = useState(false);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const [editing, setEditing] = useState<AdminUserDTO | null>(null);
  const [editName, setEditName] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [editPassword, setEditPassword] = useState("");

  const loadStaff = useCallback(async () => {
    const res = await fetch("/api/v1/admin/staff");
    const json = (await res.json()) as { success: boolean; data?: { items: AdminUserDTO[] } };
    if (json.success && json.data) setStaff(json.data.items);
  }, []);

  useEffect(() => {
    void loadStaff();
  }, [loadStaff]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/v1/admin/staff", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, email, password, role: "staff_verifier" }),
    });
    const json = (await res.json()) as { success: boolean; error?: { message: string } };
    if (json.success) {
      toast({ title: "Staff verifier created" });
      setOpen(false);
      setName("");
      setEmail("");
      setPassword("");
      void loadStaff();
    } else {
      toast({ title: json.error?.message || "Create failed", variant: "destructive" });
    }
  };

  const toggleActive = async (item: AdminUserDTO) => {
    const res = await fetch(`/api/v1/admin/staff/${item._id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !item.isActive }),
    });
    if (res.ok) {
      toast({ title: `Staff ${item.isActive ? "disabled & sessions revoked" : "enabled"}` });
      void loadStaff();
    }
  };

  const openEditDialog = (item: AdminUserDTO) => {
    setEditing(item);
    setEditName(item.name);
    setEditEmail(item.email);
    setEditPassword("");
  };

  const handleEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    const payload: Record<string, string> = {
      name: editName.trim(),
      email: editEmail.trim(),
    };
    if (editPassword.trim()) {
      payload.resetPassword = editPassword;
    }

    const res = await fetch(`/api/v1/admin/staff/${editing._id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const json = (await res.json()) as { success: boolean; error?: { message: string } };
    if (json.success) {
      toast({
        title: editPassword.trim()
          ? "Account updated & sessions revoked (please sign in again if editing yourself)"
          : "Account updated",
      });
      setEditing(null);
      void loadStaff();
    } else {
      toast({ title: json.error?.message || "Update failed", variant: "destructive" });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-slate-900">Admin &amp; Staff Management</h1>
        <Button onClick={() => setOpen(true)} className="gap-2 bg-emerald-600 hover:bg-emerald-700">
          <Plus className="h-4 w-4" />
          Add Staff Verifier
        </Button>
      </div>

      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Name</TableHead>
            <TableHead>Email</TableHead>
            <TableHead>Role</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {staff.map((s) => (
            <TableRow key={s._id}>
              <TableCell className="font-semibold">{s.name}</TableCell>
              <TableCell>{s.email}</TableCell>
              <TableCell>
                <Badge variant={s.role === "super_admin" ? "default" : "secondary"}>{s.role}</Badge>
              </TableCell>
              <TableCell>
                <Badge variant={s.isActive ? "success" : "destructive"}>
                  {s.isActive ? "Active" : "Disabled"}
                </Badge>
              </TableCell>
              <TableCell className="flex flex-wrap gap-2">
                <Button size="sm" variant="outline" onClick={() => openEditDialog(s)} className="gap-1">
                  <Pencil className="h-3.5 w-3.5" />
                  Edit
                </Button>
                {s.role === "staff_verifier" && (
                  <Button size="sm" variant="outline" onClick={() => void toggleActive(s)}>
                    {s.isActive ? "Disable & Revoke" : "Enable"}
                  </Button>
                )}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogHeader>
          <DialogTitle>Provision Staff Verifier</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <Label>Name</Label>
            <Input required value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div>
            <Label>Email</Label>
            <Input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <div>
            <Label>Password (min 8 chars)</Label>
            <Input
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" className="bg-emerald-600 hover:bg-emerald-700">
              Create Staff
            </Button>
          </DialogFooter>
        </form>
      </Dialog>

      <Dialog open={!!editing} onOpenChange={(v) => !v && setEditing(null)}>
        <DialogHeader>
          <DialogTitle>Edit Account ({editing?.role})</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleEdit} className="space-y-4">
          <div>
            <Label>Name</Label>
            <Input required value={editName} onChange={(e) => setEditName(e.target.value)} />
          </div>
          <div>
            <Label>Email</Label>
            <Input
              type="email"
              required
              value={editEmail}
              onChange={(e) => setEditEmail(e.target.value)}
            />
          </div>
          <div>
            <Label>New Password (optional, min 8 chars)</Label>
            <Input
              type="password"
              minLength={8}
              placeholder="Leave blank to keep current password"
              value={editPassword}
              onChange={(e) => setEditPassword(e.target.value)}
            />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setEditing(null)}>
              Cancel
            </Button>
            <Button type="submit" className="bg-emerald-600 hover:bg-emerald-700">
              Save Changes
            </Button>
          </DialogFooter>
        </form>
      </Dialog>
    </div>
  );
}
