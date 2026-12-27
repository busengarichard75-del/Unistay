// src/app/admin/videos/page.tsx
"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useAuth } from "@/lib/AuthContext";
import { isAdminEmail } from "@/lib/admin";
import { verifyAdminPassword } from "@/services/adminGateService";
import { db } from "@/lib/firebase";
import { collection, query, where, getDocs } from "firebase/firestore";
import { updateProperty } from "@/services/propertyService";
import { updateService } from "@/services/serviceService";
import { updateProduct } from "@/services/productService";
import { VideoPlayer } from "@/components/video/VideoPlayer";
import { getVideoTypeLabel } from "@/lib/videoUtils";
import { toast } from "sonner";
import {
  Shield,
  Video,
  CheckCircle2,
  XCircle,
  Clock,
  ArrowLeft,
  RefreshCw,
  Eye,
  AlertTriangle,
} from "lucide-react";

interface AdminVideoItem {
  kind: "property" | "service" | "product";
  id: string;
  ownerId: string;
  title: string;
  location: string;
  videoUrl: string;
  videoId: string;
  videoType?: string | null;
  videoStatus: "pending" | "approved" | "rejected";
  videoSubmittedAt?: number | null;
  videoRejectReason?: string | null;
}

export default function AdminVideosPage() {
  const { user, isLoading } = useAuth();
  const router = useRouter();

  const [pin, setPin] = useState("");
  const [isPinVerified, setIsPinVerified] = useState(false);
  const [pinError, setPinError] = useState("");

  const [items, setItems] = useState<AdminVideoItem[]>([]);
  const [isFetching, setIsFetching] = useState(false);
  const [tab, setTab] = useState<"pending" | "approved" | "rejected">("pending");
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [rejectTarget, setRejectTarget] = useState<AdminVideoItem | null>(null);
  const [rejectReason, setRejectReason] = useState("");

  useEffect(() => {
    if (isLoading) return;
    if (!isAdminEmail(user?.email)) {
      router.push("/");
    }
  }, [user, isLoading, router]);

  const fetchVideos = async () => {
    setIsFetching(true);
    try {
      const collections = ["properties", "services", "products"] as const;
      const statuses = ["pending", "approved", "rejected"] as const;
      const promises: Promise<any>[] = [];

      for (const col of collections) {
        for (const st of statuses) {
          promises.push(
            getDocs(query(collection(db, col), where("videoStatus", "==", st)))
          );
        }
      }

      const snaps = await Promise.all(promises);
      const collected: AdminVideoItem[] = [];

      let idx = 0;
      for (const col of collections) {
        for (const st of statuses) {
          const snap = snaps[idx++];
          snap.forEach((docSnap: any) => {
            const d = docSnap.data();
            if (!d.videoUrl && !d.videoId) return;
            collected.push({
              kind:
                col === "properties"
                  ? "property"
                  : col === "services"
                  ? "service"
                  : "product",
              id: docSnap.id,
              ownerId: d.ownerId || "",
              title:
                d.title || d.name || "Untitled listing",
              location: d.location || d.university || "Campus",
              videoUrl: d.videoUrl || "",
              videoId: d.videoId || "",
              videoType: d.videoType || null,
              videoStatus: (d.videoStatus || st) as any,
              videoSubmittedAt: d.videoSubmittedAt || null,
              videoRejectReason: d.videoRejectReason || null,
            });
          });
        }
      }

      collected.sort(
        (a, b) => (b.videoSubmittedAt || 0) - (a.videoSubmittedAt || 0)
      );
      setItems(collected);
    } catch (err) {
      console.error("Failed to fetch videos:", err);
      toast.error("Failed to load videos.");
    } finally {
      setIsFetching(false);
    }
  };

  useEffect(() => {
    if (isPinVerified) fetchVideos();
  }, [isPinVerified]);

  async function handlePinSubmit(e: React.FormEvent) {
    e.preventDefault();
    try {
      const ok = await verifyAdminPassword(pin);
      if (ok) {
        setIsPinVerified(true);
        setPinError("");
      } else {
        setPinError("Incorrect password.");
        setPin("");
      }
    } catch {
      setPinError("Verification failed.");
    }
  }

  async function setVideoStatus(
    item: AdminVideoItem,
    status: "approved" | "rejected",
    reason?: string
  ) {
    const key = `${item.kind}:${item.id}`;
    setBusyKey(key);
    try {
      const payload: any = {
        videoStatus: status,
        videoReviewedAt: Date.now(),
        videoReviewedBy: user?.email || "admin",
        videoRejectReason: status === "rejected" ? reason || "Rejected by admin" : null,
        updatedAt: Date.now(),
      };
      if (item.kind === "property") {
        await updateProperty(item.id, payload);
      } else if (item.kind === "service") {
        await updateService(item.id, payload);
      } else {
        await updateProduct(item.id, payload);
      }

      setItems((prev) =>
        prev.map((x) =>
          x.kind === item.kind && x.id === item.id
            ? {
                ...x,
                videoStatus: status,
                videoRejectReason: payload.videoRejectReason,
              }
            : x
        )
      );
      toast.success(
        status === "approved"
          ? "Video approved and now live!"
          : "Video rejected."
      );
    } catch (err) {
      console.error("Status update failed:", err);
      toast.error("Failed to update video status.");
    } finally {
      setBusyKey(null);
    }
  }

  const filtered = useMemo(
    () => items.filter((i) => i.videoStatus === tab),
    [items, tab]
  );

  const pendingCount = items.filter((i) => i.videoStatus === "pending").length;
  const approvedCount = items.filter((i) => i.videoStatus === "approved").length;
  const rejectedCount = items.filter((i) => i.videoStatus === "rejected").length;

  if (isLoading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#0a0a0a]">
        <p className="text-sm text-gray-400">Loading...</p>
      </main>
    );
  }

  if (!isPinVerified) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#0a0a0a] px-4">
        <div className="w-full max-w-sm rounded-2xl border border-gray-800 bg-gray-900/60 p-8 shadow-2xl">
          <div className="mb-6 flex items-center gap-3">
            <Video size={26} className="text-blue-400" />
            <h2 className="text-xl font-bold text-white">
              Admin Video Control
            </h2>
          </div>
          <form onSubmit={handlePinSubmit} className="space-y-4">
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-300">
                Admin Password
              </label>
              <input
                type="password"
                value={pin}
                onChange={(e) => setPin(e.target.value)}
                placeholder="Enter admin password"
                className="w-full rounded-lg border border-gray-700 bg-gray-800 px-4 py-3 text-center text-lg text-white placeholder-gray-500 outline-none focus:border-blue-500"
                autoFocus
              />
              {pinError && (
                <p className="mt-2 text-sm text-red-400">{pinError}</p>
              )}
            </div>
            <button
              type="submit"
              disabled={!pin}
              className="w-full rounded-lg bg-blue-600 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
            >
              Unlock Video Control
            </button>
          </form>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#0a0a0a] p-4 text-gray-200 sm:p-6">
      <div className="mx-auto max-w-6xl">
        {/* Header */}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link
              href="/admin"
              className="flex items-center gap-1.5 rounded-lg bg-gray-800 px-3 py-2 text-xs font-medium text-gray-300 hover:bg-gray-700"
            >
              <ArrowLeft size={14} /> Admin Home
            </Link>
            <div>
              <h1 className="flex items-center gap-2 text-lg font-bold text-white">
                <Video size={20} className="text-blue-400" />
                Video Quality Control
              </h1>
              <p className="text-xs text-gray-500">
                Approve or reject showcase videos submitted by providers &amp; landlords.
              </p>
            </div>
          </div>
          <button
            onClick={fetchVideos}
            disabled={isFetching}
            className="flex items-center gap-1.5 rounded-lg bg-gray-800 px-3.5 py-2 text-xs font-medium text-gray-300 hover:bg-gray-700 disabled:opacity-50"
          >
            <RefreshCw size={13} className={isFetching ? "animate-spin" : ""} />
            Refresh
          </button>
        </div>

        {/* Tabs */}
        <div className="mb-5 flex flex-wrap gap-2">
          <TabBtn
            active={tab === "pending"}
            onClick={() => setTab("pending")}
            label={`Pending (${pendingCount})`}
            color="amber"
          />
          <TabBtn
            active={tab === "approved"}
            onClick={() => setTab("approved")}
            label={`Approved / Live (${approvedCount})`}
            color="emerald"
          />
          <TabBtn
            active={tab === "rejected"}
            onClick={() => setTab("rejected")}
            label={`Rejected (${rejectedCount})`}
            color="red"
          />
        </div>

        {/* List */}
        {isFetching ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-28 animate-pulse rounded-2xl bg-gray-900"
              />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-2xl border border-gray-800 bg-gray-900/40 p-12 text-center">
            <Video size={32} className="mx-auto mb-3 text-gray-600" />
            <p className="text-sm font-medium text-gray-400">
              No {tab} videos right now.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {filtered.map((item) => {
              const key = `${item.kind}:${item.id}`;
              const busy = busyKey === key;
              return (
                <div
                  key={key}
                  className="flex flex-col gap-4 rounded-2xl border border-gray-800 bg-gray-900/60 p-4 md:flex-row md:items-center"
                >
                  {/* Video preview */}
                  <div className="w-full shrink-0 md:w-64">
                    <VideoPlayer
                      videoId={item.videoId}
                      url={item.videoUrl}
                      title={item.title}
                    />
                  </div>

                  {/* Info */}
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-blue-900/50 px-2.5 py-0.5 text-[10px] font-bold uppercase text-blue-300 border border-blue-800/50">
                        {item.kind}
                      </span>
                      <span className="rounded-full bg-purple-900/50 px-2.5 py-0.5 text-[10px] font-bold text-purple-200 border border-purple-800/50">
                        {getVideoTypeLabel(item.videoType)}
                      </span>
                    </div>
                    <h3 className="mt-1.5 text-base font-bold text-white">
                      {item.title}
                    </h3>
                    <p className="text-xs text-gray-400">📍 {item.location}</p>
                    <p className="mt-1 break-all text-[11px] text-gray-500">
                      Link: {item.videoUrl}
                    </p>

                    {item.videoStatus === "rejected" && item.videoRejectReason && (
                      <p className="mt-2 inline-flex items-center gap-1 rounded-lg bg-red-900/30 px-2.5 py-1 text-xs text-red-300 border border-red-800/40">
                        <AlertTriangle size={12} /> {item.videoRejectReason}
                      </p>
                    )}
                  </div>

                  {/* Actions */}
                  <div className="flex shrink-0 flex-wrap gap-2 md:flex-col">
                    {item.videoStatus !== "approved" && (
                      <button
                        onClick={() => setVideoStatus(item, "approved")}
                        disabled={busy}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                      >
                        <CheckCircle2 size={14} /> Approve
                      </button>
                    )}
                    {item.videoStatus !== "rejected" && (
                      <button
                        onClick={() => {
                          setRejectTarget(item);
                          setRejectReason("");
                        }}
                        disabled={busy}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-red-700 disabled:opacity-50"
                      >
                        <XCircle size={14} />
                        {item.videoStatus === "approved" ? "Revoke / Hide" : "Reject"}
                      </button>
                    )}
                    <a
                      href={item.videoUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-gray-800 px-3.5 py-2 text-xs font-medium text-gray-300 hover:bg-gray-700"
                    >
                      <Eye size={13} /> Open on YouTube
                    </a>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Reject Modal */}
      {rejectTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-4"
          onClick={() => setRejectTarget(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-gray-800 bg-gray-900 p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-base font-bold text-white">
              {rejectTarget.videoStatus === "approved"
                ? "Revoke & hide this video?"
                : "Reject this video?"}
            </h3>
            <p className="mt-1 text-xs text-gray-400">
              {rejectTarget.title}
            </p>
            <div className="mt-4">
              <label className="mb-1.5 block text-xs font-medium text-gray-400">
                Reason (shown to the uploader)
              </label>
              <textarea
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                rows={3}
                placeholder="e.g., Video doesn't match the listing, low quality, or not Unlisted..."
                className="w-full rounded-lg border border-gray-700 bg-gray-800 px-3 py-2.5 text-sm text-white outline-none focus:border-red-500"
                autoFocus
              />
            </div>
            <div className="mt-5 flex gap-2">
              <button
                onClick={() => setRejectTarget(null)}
                className="flex-1 rounded-lg bg-gray-800 px-4 py-2.5 text-sm text-gray-300 hover:bg-gray-700"
              >
                Cancel
              </button>
              <button
                onClick={async () => {
                  const target = rejectTarget;
                  const reason = rejectReason.trim() || "Rejected by admin";
                  setRejectTarget(null);
                  await setVideoStatus(target, "rejected", reason);
                }}
                className="flex-1 rounded-lg bg-red-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-red-700"
              >
                Confirm Reject
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}

function TabBtn({
  active,
  onClick,
  label,
  color,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
  color: "amber" | "emerald" | "red";
}) {
  const activeStyles = {
    amber: "bg-amber-600 text-white border-amber-500",
    emerald: "bg-emerald-600 text-white border-emerald-500",
    red: "bg-red-600 text-white border-red-500",
  }[color];

  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-xl border px-4 py-2 text-xs font-bold transition-colors ${
        active
          ? activeStyles
          : "border-gray-800 bg-gray-900 text-gray-400 hover:bg-gray-800"
      }`}
    >
      {label}
    </button>
  );
}