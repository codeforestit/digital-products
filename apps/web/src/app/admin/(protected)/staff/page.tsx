"use client";

import React, { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import type { AdminUserDTO } from "@digital-product/shared";
import { Pencil, Plus, Upload } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useToast } from "@/components/ui/toast";

export default function AdminStaffPage() {
  const router = useRouter();
  const { toast } = useToast();
  const [staff, setStaff] = useState<AdminUserDTO[]>([]);
  const [open, setOpen] = useState(false);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const [editing, setEditing] = useState<AdminUserDTO | null>(null);
  const [editName, setEditName] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [editAvatarUrl, setEditAvatarUrl] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editDesignation, setEditDesignation] = useState("");
  const [editBio, setEditBio] = useState("");
  const [editPassword, setEditPassword] = useState("");
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [cropSrc, setCropSrc] = useState<string | null>(null);
  const [cropName, setCropName] = useState("avatar.png");
  const [cropZoom, setCropZoom] = useState(1.15);
  const [cropX, setCropX] = useState(0);
  const [cropY, setCropY] = useState(-10);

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
    setEditAvatarUrl(item.avatarUrl ?? "");
    setEditPhone(item.phone ?? "");
    setEditDesignation(item.designation ?? "");
    setEditBio(item.bio ?? "");
    setEditPassword("");
    setCropSrc(null);
  };

  const renderCrispAvatarBlob = async (): Promise<Blob> => {
    if (!cropSrc) throw new Error("No image selected");
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Failed to load image"));
      el.src = cropSrc;
    });

    const minDim = Math.min(img.naturalWidth, img.naturalHeight);
    const cropSize = minDim / cropZoom;
    const maxShiftX = (img.naturalWidth - cropSize) / 2;
    const maxShiftY = (img.naturalHeight - cropSize) / 2;
    const sx = Math.max(
      0,
      Math.min(img.naturalWidth - cropSize, (img.naturalWidth - cropSize) / 2 + (cropX / 50) * maxShiftX)
    );
    const sy = Math.max(
      0,
      Math.min(img.naturalHeight - cropSize, (img.naturalHeight - cropSize) / 2 + (cropY / 50) * maxShiftY)
    );

    // Step-down resampling keeps large photos razor-sharp at 256x256
    let curW = Math.max(256, Math.round(cropSize));
    let curCanvas = document.createElement("canvas");
    curCanvas.width = curW;
    curCanvas.height = curW;
    const curCtx = curCanvas.getContext("2d");
    if (!curCtx) throw new Error("Canvas unsupported");
    curCtx.imageSmoothingEnabled = true;
    curCtx.imageSmoothingQuality = "high";
    curCtx.drawImage(img, sx, sy, cropSize, cropSize, 0, 0, curW, curW);

    while (curW > 512) {
      const nextW = Math.max(256, Math.round(curW / 2));
      const nextCanvas = document.createElement("canvas");
      nextCanvas.width = nextW;
      nextCanvas.height = nextW;
      const nextCtx = nextCanvas.getContext("2d");
      if (!nextCtx) break;
      nextCtx.imageSmoothingEnabled = true;
      nextCtx.imageSmoothingQuality = "high";
      nextCtx.drawImage(curCanvas, 0, 0, curW, curW, 0, 0, nextW, nextW);
      curCanvas = nextCanvas;
      curW = nextW;
    }

    const outCanvas = document.createElement("canvas");
    outCanvas.width = 256;
    outCanvas.height = 256;
    const outCtx = outCanvas.getContext("2d");
    if (!outCtx) throw new Error("Canvas unsupported");
    outCtx.imageSmoothingEnabled = true;
    outCtx.imageSmoothingQuality = "high";
    outCtx.drawImage(curCanvas, 0, 0, curW, curW, 0, 0, 256, 256);

    return new Promise<Blob>((resolve, reject) => {
      outCanvas.toBlob(
        (blob) => (blob ? resolve(blob) : reject(new Error("Failed to encode avatar"))),
        "image/png",
        1
      );
    });
  };

  const handleSelectAvatarFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setCropSrc(reader.result);
        setCropName(file.name.replace(/\.[^.]+$/, "") + "-avatar.png");
        setCropZoom(1.15);
        setCropX(0);
        setCropY(-10);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleConfirmCropUpload = async () => {
    setUploadingAvatar(true);
    try {
      const blob = await renderCrispAvatarBlob();
      const presignRes = await fetch("/api/v1/admin/uploads/presign", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bucketType: "public",
          fileName: cropName,
          contentType: "image/png",
          fileSize: blob.size,
        }),
      });
      const presignJson = (await presignRes.json()) as {
        success: boolean;
        data?: { uploadUrl: string; publicUrl?: string };
        error?: { message: string };
      };
      if (!presignJson.success || !presignJson.data) {
        toast({ title: presignJson.error?.message || "Upload failed", variant: "destructive" });
        return;
      }

      const putRes = await fetch(presignJson.data.uploadUrl, {
        method: "PUT",
        headers: { "Content-Type": "image/png" },
        body: blob,
      });
      if (!putRes.ok) {
        toast({ title: "Failed to upload avatar image", variant: "destructive" });
        return;
      }

      if (presignJson.data.publicUrl) {
        setEditAvatarUrl(presignJson.data.publicUrl);
        setCropSrc(null);
        toast({ title: "Crisp 256x256 profile photo uploaded" });
      }
    } catch {
      toast({ title: "Network error during avatar upload", variant: "destructive" });
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    const payload: Record<string, string | null> = {
      name: editName.trim(),
      email: editEmail.trim(),
      avatarUrl: editAvatarUrl.trim() || null,
      phone: editPhone.trim() || null,
      designation: editDesignation.trim() || null,
      bio: editBio.trim() || null,
    };
    if (editPassword.trim()) {
      payload.resetPassword = editPassword;
    }

    const res = await fetch(`/api/v1/admin/staff/${editing._id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const json = (await res.json()) as {
      success: boolean;
      error?: { message: string; details?: Array<{ field: string; message: string }> };
    };
    if (json.success) {
      toast({
        title: editPassword.trim()
          ? "Profile updated & sessions revoked (please sign in again)"
          : "Profile details updated",
      });
      setEditing(null);
      void loadStaff();
      router.refresh();
    } else {
      const detail = json.error?.details?.map((d) => `${d.field}: ${d.message}`).join(", ");
      toast({
        title: detail ? `${json.error?.message}: ${detail}` : json.error?.message || "Update failed",
        variant: "destructive",
      });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Admin &amp; Staff Management</h1>
          <p className="text-sm text-slate-500">Manage super admins, verifiers, profile photos, and access</p>
        </div>
        <Button onClick={() => setOpen(true)} variant="default" className="gap-2">
          <Plus className="h-4 w-4" />
          Add Staff Verifier
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl bg-[#EFF4FE] p-4">
          <p className="text-xs font-medium text-slate-600">Total Team Accounts</p>
          <p className="mt-1.5 text-2xl font-extrabold text-slate-900">{staff.length}</p>
        </div>
        <div className="rounded-2xl bg-[#ECFDF5] p-4">
          <p className="text-xs font-medium text-slate-600">Active Accounts</p>
          <p className="mt-1.5 text-2xl font-extrabold text-emerald-700">
            {staff.filter((s) => s.isActive).length}
          </p>
        </div>
        <div className="rounded-2xl bg-[#FDF3EA] p-4">
          <p className="text-xs font-medium text-slate-600">Staff Verifiers</p>
          <p className="mt-1.5 text-2xl font-extrabold text-amber-800">
            {staff.filter((s) => s.role === "staff_verifier").length}
          </p>
        </div>
      </div>

      <Table className="min-w-[680px]">
        <TableHeader>
          <TableRow>
            <TableHead>Profile</TableHead>
            <TableHead>Email &amp; Phone</TableHead>
            <TableHead>Role</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {staff.map((s) => (
            <TableRow key={s._id}>
              <TableCell>
                <div className="flex items-center gap-3">
                  {s.avatarUrl ? (
                    <img
                      src={s.avatarUrl}
                      alt={s.name}
                      className="h-10 w-10 rounded-full border object-cover"
                    />
                  ) : (
                    <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-violet-100 text-xs font-bold text-violet-700">
                      {s.name.slice(0, 2).toUpperCase()}
                    </span>
                  )}
                  <div>
                    <p className="font-semibold text-slate-900">{s.name}</p>
                    <p className="text-xs text-slate-500">
                      {s.designation || (s.role === "super_admin" ? "Super Admin" : "Staff Verifier")}
                    </p>
                  </div>
                </div>
              </TableCell>
              <TableCell>
                <p className="text-sm">{s.email}</p>
                {s.phone && <p className="text-xs text-slate-500">{s.phone}</p>}
              </TableCell>
              <TableCell>
                <Badge variant={s.role === "super_admin" ? "default" : "secondary"}>{s.role}</Badge>
              </TableCell>
              <TableCell>
                <Badge variant={s.isActive ? "success" : "destructive"}>
                  {s.isActive ? "Active" : "Disabled"}
                </Badge>
              </TableCell>
              <TableCell className="flex flex-wrap gap-2">
                <Button size="sm" variant="sky" onClick={() => openEditDialog(s)} className="gap-1">
                  <Pencil className="h-3.5 w-3.5" />
                  Edit Details
                </Button>
                {s.role === "staff_verifier" && (
                  <Button
                    size="sm"
                    variant={s.isActive ? "softDanger" : "default"}
                    onClick={() => void toggleActive(s)}
                  >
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
            <Button type="submit" variant="default">
              Create Staff
            </Button>
          </DialogFooter>
        </form>
      </Dialog>

      <Dialog open={!!editing} onOpenChange={(v) => !v && setEditing(null)}>
        <DialogHeader>
          <DialogTitle>Edit Profile &amp; Details ({editing?.role})</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleEdit} className="space-y-4">
          <div className="flex items-center gap-4 rounded-xl border bg-slate-50 p-3">
            {editAvatarUrl ? (
              <img
                src={editAvatarUrl}
                alt={editName}
                className="h-14 w-14 rounded-full border object-cover"
              />
            ) : (
              <span className="inline-flex h-14 w-14 items-center justify-center rounded-full bg-violet-100 text-base font-bold text-violet-700">
                {editName.slice(0, 2).toUpperCase() || "AD"}
              </span>
            )}
            <div className="flex-1 space-y-1.5">
              <Label>Profile Image URL (or Upload)</Label>
              <Input
                value={editAvatarUrl}
                onChange={(e) => setEditAvatarUrl(e.target.value)}
                placeholder="https://..."
              />
              <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-[#0A5A57] hover:underline">
                <Upload className="h-3.5 w-3.5" />
                {uploadingAvatar ? "Uploading..." : "Upload & Center Headshot"}
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    e.target.value = "";
                    if (f) handleSelectAvatarFile(f);
                  }}
                />
              </label>
            </div>
          </div>

          {cropSrc && (
            <div className="space-y-3 rounded-2xl border border-[#44ED90]/60 bg-[#44ED90]/10 p-4">
              <div className="flex flex-wrap items-center gap-4">
                <div className="relative h-28 w-28 shrink-0 overflow-hidden rounded-full border-2 border-[#0A5A57] bg-white shadow-sm">
                  <img
                    src={cropSrc}
                    alt="Headshot Preview"
                    style={{
                      transform: `scale(${cropZoom}) translate(${-cropX * 0.4}%, ${-cropY * 0.4}%)`,
                      transformOrigin: "center center",
                    }}
                    className="h-full w-full object-cover"
                  />
                </div>
                <div className="min-w-[200px] flex-1 space-y-2 text-xs">
                  <div>
                    <div className="mb-0.5 flex justify-between font-medium text-slate-700">
                      <span>Zoom</span>
                      <span>{cropZoom.toFixed(2)}x</span>
                    </div>
                    <input
                      type="range"
                      min="1"
                      max="2.5"
                      step="0.05"
                      value={cropZoom}
                      onChange={(e) => setCropZoom(Number(e.target.value))}
                      className="w-full accent-[#0A5A57]"
                    />
                  </div>
                  <div>
                    <div className="mb-0.5 flex justify-between font-medium text-slate-700">
                      <span>Left / Right</span>
                      <span>{cropX}%</span>
                    </div>
                    <input
                      type="range"
                      min="-50"
                      max="50"
                      step="1"
                      value={cropX}
                      onChange={(e) => setCropX(Number(e.target.value))}
                      className="w-full accent-[#0A5A57]"
                    />
                  </div>
                  <div>
                    <div className="mb-0.5 flex justify-between font-medium text-slate-700">
                      <span>Up / Down (Face Height)</span>
                      <span>{cropY}%</span>
                    </div>
                    <input
                      type="range"
                      min="-50"
                      max="50"
                      step="1"
                      value={cropY}
                      onChange={(e) => setCropY(Number(e.target.value))}
                      className="w-full accent-[#0A5A57]"
                    />
                  </div>
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setCropSrc(null)}
                  disabled={uploadingAvatar}
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  size="sm"
                  onClick={() => void handleConfirmCropUpload()}
                  disabled={uploadingAvatar}
                >
                  {uploadingAvatar ? "Uploading..." : "Crop & Upload (256x256)"}
                </Button>
              </div>
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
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
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label>Designation / Title</Label>
              <Input
                value={editDesignation}
                onChange={(e) => setEditDesignation(e.target.value)}
                placeholder="Founder / Store Manager"
              />
            </div>
            <div>
              <Label>Phone</Label>
              <Input
                value={editPhone}
                onChange={(e) => setEditPhone(e.target.value)}
                placeholder="017XXXXXXXX"
              />
            </div>
          </div>

          <div>
            <Label>Bio / Notes</Label>
            <textarea
              rows={2}
              value={editBio}
              onChange={(e) => setEditBio(e.target.value)}
              placeholder="Short bio or role notes..."
              className="w-full rounded-md border p-2 text-sm"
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
            <Button type="submit" variant="default">
              Save Changes
            </Button>
          </DialogFooter>
        </form>
      </Dialog>
    </div>
  );
}
