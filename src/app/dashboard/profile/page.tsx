// src/app/dashboard/profile/page.tsx
"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  doc,
  getDoc,
  updateDoc,
  deleteDoc,
} from "firebase/firestore";
import {
  sendPasswordResetEmail,
  deleteUser,
  signOut,
  EmailAuthProvider,
  reauthenticateWithCredential,
} from "firebase/auth";
import { auth, db } from "@/lib/firebase";
import { useAuth } from "@/lib/AuthContext";
import { BackButton } from "@/components/ui/BackButton";
import { universities } from "@/data/universities";
import { getServicesByOwner } from "@/services/serviceService";
import { getProductsByOwner } from "@/services/productService";
import { ShopAppearanceEditor } from "@/components/provider/ShopAppearanceEditor";
import { toast } from "sonner";
import {
  User as UserIcon,
  Mail,
  Phone,
  School,
  Lock,
  LogOut,
  Trash2,
  Save,
  Shield,
  AlertTriangle,
  X,
  IdCard,
  Camera,
  Loader2,
  Sparkles,
  Palette,
  Store,
  ChevronRight,
} from "lucide-react";
import type { Service } from "@/types/service";
import type { Product } from "@/types/product";

const ADMIN_EMAILS = ["admin@unistay.com", "busengarichard75@gmail.com"];

export default function ProfilePage() {
  const router = useRouter();
  const { user, isLoading, refreshUser, signOut: contextSignOut } = useAuth();

  const [isFetching, setIsFetching] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState("");

  // 🔐 Re-auth modal
  const [showReauthModal, setShowReauthModal] = useState(false);
  const [reauthPassword, setReauthPassword] = useState("");
  const [reauthError, setReauthError] = useState("");
  const [isReauthing, setIsReauthing] = useState(false);

  // Editable fields
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [university, setUniversity] = useState("");
  const [studentNumber, setStudentNumber] = useState("");
  const [businessName, setBusinessName] = useState("");
  const [whatsapp, setWhatsapp] = useState("");

  // ── Avatar (service_provider only) ──
  const [photoURL, setPhotoURL] = useState<string | undefined>(undefined);
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
  const avatarInputRef = useRef<HTMLInputElement | null>(null);

  // ── Shop appearance (service_provider only) ──
  const [services, setServices] = useState<Service[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [isLoadingListings, setIsLoadingListings] = useState(false);

  const [original, setOriginal] = useState({
    fullName: "",
    phone: "",
    university: "",
    studentNumber: "",
    businessName: "",
    whatsapp: "",
  });

  // ─── Fetch user doc ─────────────────────────────────────────
  useEffect(() => {
    if (!user) return;
    let active = true;
    const load = async () => {
      try {
        const snap = await getDoc(doc(db, "users", user.uid));
        if (!snap.exists() || !active) return;
        const data = snap.data();
        const initial = {
          fullName: data?.fullName || "",
          phone: data?.phone || "",
          university: data?.university || "",
          studentNumber: data?.studentNumber || "",
          businessName: data?.businessName || "",
          whatsapp: data?.whatsapp || "",
        };
        setFullName(initial.fullName);
        setPhone(initial.phone);
        setUniversity(initial.university);
        setStudentNumber(initial.studentNumber);
        setBusinessName(initial.businessName);
        setWhatsapp(initial.whatsapp);
        setPhotoURL(data?.photoURL || undefined);
        setOriginal(initial);
      } catch {
        // silent
      } finally {
        if (active) setIsFetching(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [user]);

  // ─── Fetch provider's listings ────
  useEffect(() => {
    if (!user || user.role !== "service_provider") return;
    let active = true;
    setIsLoadingListings(true);
    Promise.all([
      getServicesByOwner(user.uid),
      getProductsByOwner(user.uid),
    ])
      .then(([svc, prd]) => {
        if (!active) return;
        setServices(svc);
        setProducts(prd);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setIsLoadingListings(false);
      });
    return () => {
      active = false;
    };
  }, [user]);

  const isStudent = user?.role === "student";
  const isLandlord = user?.role === "landlord";
  const isProvider = user?.role === "service_provider";
  const isAdmin = user?.email ? ADMIN_EMAILS.includes(user.email) : false;

  const hasChanges =
    fullName.trim() !== original.fullName ||
    phone.trim() !== original.phone ||
    university !== original.university ||
    studentNumber.trim() !== original.studentNumber ||
    businessName.trim() !== original.businessName ||
    whatsapp.trim() !== original.whatsapp;

  // ─── Avatar upload ─────────────────────────────────────
  async function handleAvatarPick(file: File) {
    if (!user) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Please pick an image file.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error("Image must be under 5 MB.");
      return;
    }

    setIsUploadingAvatar(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/upload", { method: "POST", body: formData });
      if (!res.ok) throw new Error("Upload failed");
      const data = await res.json();
      const url: string | undefined = data?.url || data?.secure_url || data?.data?.url;
      if (!url) throw new Error("No URL returned");

      await updateDoc(doc(db, "users", user.uid), { photoURL: url });
      setPhotoURL(url);
      if (refreshUser) await refreshUser();
      toast.success("Profile picture updated!");
    } catch (err) {
      console.error("Avatar upload failed:", err);
      toast.error("Failed to upload profile picture.");
    } finally {
      setIsUploadingAvatar(false);
      if (avatarInputRef.current) avatarInputRef.current.value = "";
    }
  }

  function handleAvatarChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) handleAvatarPick(file);
  }

  async function handleRemoveAvatar() {
    if (!user) return;
    if (!window.confirm("Remove your profile picture?")) return;
    setIsUploadingAvatar(true);
    try {
      await updateDoc(doc(db, "users", user.uid), { photoURL: null });
      setPhotoURL(undefined);
      if (refreshUser) await refreshUser();
      toast.success("Profile picture removed.");
    } catch {
      toast.error("Failed to remove profile picture.");
    } finally {
      setIsUploadingAvatar(false);
    }
  }

  // ─── Save profile ───────────────────────────────────────────
  async function handleSave() {
    if (!user) return;
    if (!fullName.trim()) { toast.error("Please enter your full name."); return; }
    if (!phone.trim()) { toast.error("Please enter your phone number."); return; }
    if (isStudent && !university) { toast.error("Please select your university."); return; }
    if (isProvider && !whatsapp.trim()) { toast.error("Please enter your WhatsApp number."); return; }

    setIsSaving(true);
    try {
      const payload: Record<string, any> = { fullName: fullName.trim(), phone: phone.trim() };
      if (university) payload.university = university;
      if (isStudent && studentNumber.trim()) payload.studentNumber = studentNumber.trim();
      if (isProvider) {
        if (businessName.trim()) payload.businessName = businessName.trim();
        if (whatsapp.trim()) payload.whatsapp = whatsapp.trim();
      }

      await updateDoc(doc(db, "users", user.uid), payload);
      if (refreshUser) await refreshUser();
      setOriginal({
        fullName: fullName.trim(), phone: phone.trim(), university,
        studentNumber: studentNumber.trim(), businessName: businessName.trim(), whatsapp: whatsapp.trim(),
      });
      toast.success("Profile updated!");
    } catch (err) {
      console.error("Save failed:", err);
      toast.error("Failed to save profile.");
    } finally {
      setIsSaving(false);
    }
  }

  // ─── Change password ────────────────────────────────────────
  async function handleChangePassword() {
    if (!user?.email) return;
    if (!window.confirm(`Send a password reset link to ${user.email}?`)) return;
    try {
      await sendPasswordResetEmail(auth, user.email);
      toast.success("Password reset link sent to your email.");
    } catch {
      toast.error("Failed to send reset link.");
    }
  }

  // ─── Sign out ───────────────────────────────────────────────
  async function handleSignOut() {
    if (!window.confirm("Log out of Peza?")) return;
    try {
      if (contextSignOut) await contextSignOut();
      else await signOut(auth);
      toast.success("Logged out.");
      router.push("/");
    } catch {
      toast.error("Logout failed.");
    }
  }

  // ─── Delete account ─────────────────────────────────────────
  async function handleDeleteAccount() {
    if (!user) return;
    if (deleteConfirmText !== "DELETE") {
      toast.error('Type "DELETE" to confirm.');
      return;
    }

    setIsDeleting(true);
    try {
      await deleteDoc(doc(db, "users", user.uid));
      if (auth.currentUser) {
        try {
          await deleteUser(auth.currentUser);
          toast.success("Account deleted. Goodbye 👋");
          router.push("/");
          return;
        } catch (authErr: any) {
          if (authErr?.code === "auth/requires-recent-login") {
            setShowDeleteModal(false);
            setShowReauthModal(true);
            return;
          }
          throw authErr;
        }
      }
      toast.success("Account deleted. Goodbye 👋");
      router.push("/");
    } catch (err: any) {
      console.error("Delete failed:", err);
      const message = err?.code === "permission-denied" ? "Couldn't delete. Please refresh and try again." : "Failed to delete account.";
      toast.error(message);
    } finally {
      setIsDeleting(false);
    }
  }

  // ─── Re-authenticate and complete delete ────────────────────
  async function handleReauthAndDelete() {
    if (!user?.email || !auth.currentUser) return;
    if (!reauthPassword.trim()) {
      setReauthError("Please enter your password.");
      return;
    }

    setIsReauthing(true);
    setReauthError("");
    try {
      const credential = EmailAuthProvider.credential(user.email, reauthPassword);
      await reauthenticateWithCredential(auth.currentUser, credential);
      await deleteUser(auth.currentUser);
      toast.success("Account deleted. Goodbye 👋");
      router.push("/");
    } catch (err: any) {
      console.error("Reauth/delete failed:", err);
      if (err?.code === "auth/wrong-password" || err?.code === "auth/invalid-credential") {
        setReauthError("Incorrect password. Please try again.");
      } else if (err?.code === "auth/too-many-requests") {
        setReauthError("Too many attempts. Please wait a minute.");
      } else {
        setReauthError("Something went wrong. Please try again.");
      }
    } finally {
      setIsReauthing(false);
    }
  }

  if (isLoading || isFetching || !user) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[var(--nexora-surface)]">
        <p className="text-sm text-gray-500">Loading...</p>
      </main>
    );
  }

  const initials = (fullName || user.email || "U")
    .split(" ")
    .map((n) => n[0])
    .filter(Boolean)
    .join("")
    .toUpperCase()
    .slice(0, 2);

  const roleLabel = user.role === "student" ? "Student" : user.role === "landlord" ? "Landlord" : user.role === "service_provider" ? "Service Provider" : "User";

  const inputClass = "w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm text-gray-900 outline-none transition-all placeholder:text-gray-400 focus:border-[var(--nexora-primary)] focus:ring-2 focus:ring-[var(--nexora-primary)]/15 disabled:bg-gray-50";

  return (
    <main className="min-h-screen bg-[var(--nexora-surface)] py-6 pb-20">
      <div className="mx-auto w-full max-w-4xl px-4">
        <div className="mb-4">
          <BackButton />
        </div>

        {/* ────────── HEADER ────────── */}
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[var(--nexora-navy)] to-slate-900 p-6 sm:p-8 text-white shadow-lg">
          <div className="pointer-events-none absolute -right-20 -top-20 h-48 w-48 rounded-full bg-white/5 blur-3xl" />
          <div className="relative z-10 flex flex-col items-center gap-4 sm:flex-row sm:items-start">
            {isProvider ? (
              <button
                type="button"
                onClick={() => avatarInputRef.current?.click()}
                disabled={isUploadingAvatar}
                className="group relative flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[var(--nexora-primary)] text-xl font-bold shadow-md disabled:opacity-70 border-2 border-white/20"
                aria-label="Change profile picture"
              >
                {photoURL ? (
                  <img src={photoURL} alt={fullName} className="h-full w-full object-cover" />
                ) : (
                  initials
                )}
                <span className="absolute inset-0 flex items-center justify-center bg-black/50 opacity-0 transition-opacity group-hover:opacity-100">
                  {isUploadingAvatar ? <Loader2 size={20} className="animate-spin text-white" /> : <Camera size={20} className="text-white" />}
                </span>
              </button>
            ) : (
              <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-full bg-[var(--nexora-primary)] text-xl font-bold shadow-md border-2 border-white/20">
                {initials}
              </div>
            )}

            <input ref={avatarInputRef} type="file" accept="image/*" className="hidden" onChange={handleAvatarChange} />

            <div className="min-w-0 flex-1 text-center sm:text-left">
              <h1 className="truncate text-2xl font-bold">{fullName || "Your Profile"}</h1>
              <p className="truncate text-sm text-gray-300">{user.email}</p>
              <div className="mt-2 flex flex-wrap items-center justify-center gap-2 sm:justify-start">
                <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold capitalize backdrop-blur-sm border border-white/10">
                  {roleLabel}
                </span>
                {isProvider && photoURL && (
                  <button
                    type="button"
                    onClick={handleRemoveAvatar}
                    disabled={isUploadingAvatar}
                    className="rounded-full bg-red-500/20 px-3 py-1 text-xs font-medium text-red-200 transition-colors hover:bg-red-500/30 disabled:opacity-50 border border-red-500/20"
                  >
                    Remove Picture
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* ────────── SHOP CUSTOMIZATION (PROVIDER ONLY) ────────── */}
        {isProvider && (
          <section className="relative mt-6 overflow-hidden rounded-3xl bg-white shadow-sm border border-indigo-100">
            <div className="flex items-start gap-4 border-b border-gray-100 bg-gradient-to-r from-indigo-50/50 via-purple-50/50 to-pink-50/50 px-6 py-5">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 to-purple-600 text-white shadow-sm">
                <Palette size={22} />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-lg font-bold text-[var(--nexora-navy)]">
                    Customize Your Shop
                  </h2>
                  <span className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-indigo-500 to-purple-600 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white shadow-sm">
                    <Sparkles size={10} /> Premium
                  </span>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-gray-600">
                  Make your shop stand out. Pick your brand color, add a banner, and pin your best listing to the top.
                </p>
              </div>
            </div>
            <div className="p-2 sm:p-4">
              <ShopAppearanceEditor services={services} products={products} />
            </div>
          </section>
        )}

        {/* ────────── ACCOUNT DETAILS ────────── */}
        <section className="mt-6 rounded-3xl border border-gray-200 bg-white p-6 shadow-sm">
          <div className="mb-6 flex items-center gap-2 border-b border-gray-100 pb-4">
            <UserIcon size={18} className="text-[var(--nexora-primary)]" />
            <h2 className="text-base font-semibold text-[var(--nexora-navy)]">Account Details</h2>
          </div>

          <div className="space-y-5">
            {/* Row 1: Basic Info */}
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <Field label="Full Name" icon={<UserIcon size={14} />}>
                <input type="text" value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="As on NRC" disabled={isSaving} className={inputClass} />
              </Field>
              <Field label="Email" icon={<Mail size={14} />}>
                <input type="email" value={user.email || ""} disabled className={`${inputClass} bg-gray-50 text-gray-500 cursor-not-allowed`} />
              </Field>
            </div>

            {/* Row 2: Contact & Location */}
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <Field label="Phone Number" icon={<Phone size={14} />}>
                <input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+260 97 123 4567" disabled={isSaving} className={inputClass} />
              </Field>
              <Field label={isStudent ? "University" : "University / Primary Area"} icon={<School size={14} />}>
                <select value={university} onChange={(e) => setUniversity(e.target.value)} disabled={isSaving} className={`${inputClass} appearance-none`}>
                  <option value="">Select your university</option>
                  {universities.map((u) => (
                    <option key={u.id} value={u.id} disabled={!u.isAvailable}>
                      {u.name}{!u.isAvailable ? " (coming soon)" : ""}
                    </option>
                  ))}
                </select>
              </Field>
            </div>

            {/* Row 3: Role-Specific */}
            {isStudent && (
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                <Field label="Student ID" icon={<IdCard size={14} />}>
                  <input type="text" value={studentNumber} onChange={(e) => setStudentNumber(e.target.value)} placeholder="e.g., 2023123456" disabled={isSaving} className={inputClass} />
                </Field>
              </div>
            )}

            {isProvider && (
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                <Field label="Business Name (Optional)" icon={<Store size={14} />}>
                  <input type="text" value={businessName} onChange={(e) => setBusinessName(e.target.value)} placeholder="e.g., Fresh Fade Barber" disabled={isSaving} className={inputClass} />
                </Field>
                <Field label="WhatsApp Number" icon={<Phone size={14} />}>
                  <input type="tel" value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} placeholder="+260 97 123 4567" disabled={isSaving} className={inputClass} />
                  <p className="mt-1 text-[10px] text-gray-400">Used for student contact. Never shown publicly.</p>
                </Field>
              </div>
            )}

            <div className="pt-2">
              <button
                onClick={handleSave}
                disabled={isSaving || !hasChanges}
                className="flex w-full sm:w-auto items-center justify-center gap-2 rounded-xl bg-[var(--nexora-primary)] px-8 py-3 text-sm font-semibold text-white transition-all hover:bg-[var(--nexora-primary-hover)] hover:scale-[1.02] active:scale-95 disabled:opacity-50 disabled:pointer-events-none shadow-md"
              >
                {isSaving ? (
                  <><Loader2 size={16} className="animate-spin" /> Saving...</>
                ) : (
                  <><Save size={16} /> Save Changes</>
                )}
              </button>
            </div>
          </div>
        </section>

        {/* ────────── SECURITY & ACCESS ────────── */}
        <section className="mt-6 rounded-3xl border border-gray-200 bg-white p-6 shadow-sm">
          <div className="mb-4 flex items-center gap-2 border-b border-gray-100 pb-4">
            <Shield size={18} className="text-[var(--nexora-primary)]" />
            <h2 className="text-base font-semibold text-[var(--nexora-navy)]">Security & Access</h2>
          </div>

          <div className="space-y-3">
            <button
              onClick={handleChangePassword}
              className="flex w-full items-center justify-between gap-3 rounded-2xl border border-gray-100 bg-gray-50/50 px-5 py-4 text-left transition-colors hover:border-[var(--nexora-primary)]/30 hover:bg-blue-50/50"
            >
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-blue-100 text-blue-600">
                  <Lock size={18} />
                </div>
                <div>
                  <p className="text-sm font-semibold text-[var(--nexora-navy)]">Change Password</p>
                  <p className="text-xs text-gray-500">We'll email you a secure reset link</p>
                </div>
              </div>
              <ChevronRight size={18} className="text-gray-400" />
            </button>

            <button
              onClick={handleSignOut}
              className="flex w-full items-center justify-between gap-3 rounded-2xl border border-gray-100 bg-gray-50/50 px-5 py-4 text-left transition-colors hover:border-gray-300 hover:bg-gray-100"
            >
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gray-200 text-gray-600">
                  <LogOut size={18} />
                </div>
                <div>
                  <p className="text-sm font-semibold text-gray-900">Log Out</p>
                  <p className="text-xs text-gray-500">Sign out of your Peza account</p>
                </div>
              </div>
            </button>
          </div>
        </section>

        {/* ────────── DANGER ZONE ────────── */}
        {!isAdmin && (
          <section className="mt-6 rounded-3xl border border-red-200 bg-red-50/30 p-6">
            <h2 className="mb-2 flex items-center gap-2 text-sm font-semibold text-red-700">
              <AlertTriangle size={16} /> Danger Zone
            </h2>
            <p className="mb-4 text-xs text-red-800/70 leading-relaxed max-w-2xl">
              Deleting your account is permanent. All your bookings, listings, and personal data will be wiped from our servers. This cannot be undone.
            </p>
            <button
              onClick={() => setShowDeleteModal(true)}
              className="inline-flex items-center gap-2 rounded-xl border border-red-200 bg-white px-5 py-2.5 text-sm font-semibold text-red-600 shadow-sm transition-colors hover:bg-red-50 hover:text-red-700"
            >
              <Trash2 size={14} />
              Delete My Account
            </button>
          </section>
        )}
      </div>

      {/* ─── DELETE CONFIRMATION MODAL ─── */}
      {showDeleteModal && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-sm px-3 py-3 sm:items-center sm:px-4"
          onClick={() => { if (isDeleting) return; setShowDeleteModal(false); setDeleteConfirmText(""); }}
        >
          <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-red-100 text-red-600">
                  <AlertTriangle size={22} />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-gray-900">Delete account?</h3>
                  <p className="text-xs text-red-500 font-medium">This action is permanent</p>
                </div>
              </div>
              <button onClick={() => { if (isDeleting) return; setShowDeleteModal(false); setDeleteConfirmText(""); }} className="rounded-full p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-600" aria-label="Close">
                <X size={20} />
              </button>
            </div>

            <div className="mt-5 space-y-4">
              <div className="rounded-xl bg-red-50 border border-red-100 p-3.5">
                <p className="text-xs text-red-800 leading-relaxed font-medium">
                  You will lose access to all your bookings, listings, and saved items immediately.
                </p>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-gray-600">
                  Type <span className="font-mono font-bold text-red-600 bg-red-50 px-1 rounded">DELETE</span> to confirm
                </label>
                <input
                  type="text"
                  value={deleteConfirmText}
                  onChange={(e) => setDeleteConfirmText(e.target.value)}
                  placeholder="DELETE"
                  disabled={isDeleting}
                  className="w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm font-mono text-gray-900 outline-none focus:border-red-400 focus:ring-2 focus:ring-red-200 disabled:bg-gray-50"
                  autoFocus
                />
              </div>

              <div className="flex gap-3 pt-2">
                <button onClick={() => { setShowDeleteModal(false); setDeleteConfirmText(""); }} disabled={isDeleting} className="flex-1 rounded-xl bg-gray-100 py-3 text-sm font-semibold text-gray-700 transition-colors hover:bg-gray-200 disabled:opacity-50">
                  Cancel
                </button>
                <button onClick={handleDeleteAccount} disabled={isDeleting || deleteConfirmText !== "DELETE"} className="flex-1 rounded-xl bg-red-600 py-3 text-sm font-bold text-white transition-colors hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed">
                  {isDeleting ? <Loader2 size={16} className="animate-spin inline" /> : "Delete Forever"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ─── RE-AUTH MODAL ─── */}
      {showReauthModal && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-sm px-3 py-3 sm:items-center sm:px-4" onClick={() => { if (isReauthing) return; setShowReauthModal(false); setReauthPassword(""); setReauthError(""); }}>
          <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-amber-100 text-amber-600">
                  <Shield size={22} />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-gray-900">Security Check</h3>
                  <p className="text-xs text-gray-500">Verify it's you before deleting</p>
                </div>
              </div>
              <button onClick={() => { if (isReauthing) return; setShowReauthModal(false); setReauthPassword(""); setReauthError(""); }} className="rounded-full p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-600" aria-label="Close">
                <X size={20} />
              </button>
            </div>

            <div className="mt-5 space-y-4">
              <div className="rounded-xl bg-amber-50 border border-amber-100 p-3.5">
                <p className="text-xs text-amber-800 leading-relaxed font-medium">
                  Your data has been removed from our database. Enter your password to finish closing your Firebase account.
                </p>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-gray-600">Password</label>
                <input
                  type="password"
                  value={reauthPassword}
                  onChange={(e) => { setReauthPassword(e.target.value); setReauthError(""); }}
                  onKeyDown={(e) => { if (e.key === "Enter") handleReauthAndDelete(); }}
                  placeholder="Enter your password"
                  disabled={isReauthing}
                  className="w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm text-gray-900 outline-none focus:border-amber-400 focus:ring-2 focus:ring-amber-200 disabled:bg-gray-50"
                  autoFocus
                />
                {reauthError && <p className="mt-2 text-xs font-medium text-red-600">{reauthError}</p>}
              </div>

              <div className="flex gap-3 pt-2">
                <button onClick={() => { setShowReauthModal(false); setReauthPassword(""); setReauthError(""); }} disabled={isReauthing} className="flex-1 rounded-xl bg-gray-100 py-3 text-sm font-semibold text-gray-700 transition-colors hover:bg-gray-200 disabled:opacity-50">
                  Cancel
                </button>
                <button onClick={handleReauthAndDelete} disabled={isReauthing || !reauthPassword.trim()} className="flex-1 rounded-xl bg-amber-500 py-3 text-sm font-bold text-white transition-colors hover:bg-amber-600 disabled:opacity-50 disabled:cursor-not-allowed">
                  {isReauthing ? <Loader2 size={16} className="animate-spin inline" /> : "Confirm"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}

/* ──────────────────────────────────────────────── */
/* Field wrapper                                   */
/* ──────────────────────────────────────────────── */

function Field({
  label,
  icon,
  children,
}: {
  label: string;
  icon?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-gray-600">
        {icon && <span className="text-gray-400">{icon}</span>}
        {label}
      </label>
      {children}
    </div>
  );
}