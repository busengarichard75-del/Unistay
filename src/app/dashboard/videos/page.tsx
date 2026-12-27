// src/app/dashboard/videos/page.tsx
"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Navbar } from "@/components/navbar/Navbar";
import { Footer } from "@/components/footer/Footer";
import { BackButton } from "@/components/ui/BackButton";
import { VideoPlayer } from "@/components/video/VideoPlayer";
import { useAuth } from "@/lib/AuthContext";
import { getPropertiesByOwner, updateProperty } from "@/services/propertyService";
import { getServicesByOwner, updateService } from "@/services/serviceService";
import { getProductsByOwner, updateProduct } from "@/services/productService";
import {
  extractYouTubeId,
  VIDEO_TYPES,
  getVideoTypeLabel,
  type VideoTypeId,
} from "@/lib/videoUtils";
import { toast } from "sonner";
import {
  Video,
  CheckCircle2,
  Clock,
  XCircle,
  Sparkles,
  Upload,
  ShieldCheck,
  Film,
  ChevronRight,
} from "lucide-react";

interface MyListing {
  kind: "property" | "service" | "product";
  id: string;
  title: string;
  subtitle: string;
  videoUrl?: string | null;
  videoId?: string | null;
  videoType?: string | null;
  videoStatus?: "pending" | "approved" | "rejected" | null;
  videoRejectReason?: string | null;
}

export default function DashboardVideosPage() {
  const { user, isLoading } = useAuth();
  const router = useRouter();

  const [listings, setListings] = useState<MyListing[]>([]);
  const [isFetching, setIsFetching] = useState(true);
  const [selectedKey, setSelectedKey] = useState<string>("");
  const [videoType, setVideoType] = useState<VideoTypeId>("property_walkthrough");
  const [youtubeLink, setYoutubeLink] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const isProvider = user?.role === "service_provider";
  const isLandlord = user?.role === "landlord";
  const allowed = isProvider || isLandlord;

  useEffect(() => {
    if (isLoading) return;
    if (!user) {
      router.push("/login");
      return;
    }
    if (!allowed) {
      router.push("/dashboard");
      return;
    }
    let active = true;
    const load = async () => {
      try {
        const [props, svcs, prods] = await Promise.all([
          isLandlord ? getPropertiesByOwner(user.uid) : Promise.resolve([]),
          isProvider ? getServicesByOwner(user.uid) : Promise.resolve([]),
          isProvider ? getProductsByOwner(user.uid) : Promise.resolve([]),
        ]);
        if (!active) return;

        const items: MyListing[] = [
          ...props.map((p: any) => ({
            kind: "property" as const,
            id: p.id,
            title: p.title,
            subtitle: `${p.location || "Property"} · K${p.price?.toLocaleString?.() || 0}`,
            videoUrl: p.videoUrl,
            videoId: p.videoId,
            videoType: p.videoType,
            videoStatus: p.videoStatus,
            videoRejectReason: p.videoRejectReason,
          })),
          ...svcs.map((s: any) => ({
            kind: "service" as const,
            id: s.id,
            title: s.title,
            subtitle: `${s.category || "Service"} · ${s.location || "Campus"}`,
            videoUrl: s.videoUrl,
            videoId: s.videoId,
            videoType: s.videoType,
            videoStatus: s.videoStatus,
            videoRejectReason: s.videoRejectReason,
          })),
          ...prods.map((p: any) => ({
            kind: "product" as const,
            id: p.id,
            title: p.name,
            subtitle: `${p.category || "Product"} · K${p.price?.toLocaleString?.() || 0}`,
            videoUrl: p.videoUrl,
            videoId: p.videoId,
            videoType: p.videoType,
            videoStatus: p.videoStatus,
            videoRejectReason: p.videoRejectReason,
          })),
        ];
        setListings(items);
      } catch (err) {
        console.error("Failed to load listings for videos:", err);
      } finally {
        if (active) setIsFetching(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [user, isLoading, isProvider, isLandlord, allowed, router]);

  const selectedListing = useMemo(
    () => listings.find((l) => `${l.kind}:${l.id}` === selectedKey) || null,
    [listings, selectedKey]
  );

  // Auto-pick matching video type when listing changes
  useEffect(() => {
    if (!selectedListing) return;
    const match = VIDEO_TYPES.find((t) => t.forKind === selectedListing.kind);
    if (match) setVideoType(match.id);
  }, [selectedListing]);

  const parsedId = useMemo(() => extractYouTubeId(youtubeLink), [youtubeLink]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!user || !selectedListing) {
      toast.error("Please choose a listing first.");
      return;
    }
    if (!parsedId) {
      toast.error("Please paste a valid YouTube link (Unlisted).");
      return;
    }

    setIsSubmitting(true);
    try {
      const payload: any = {
        videoUrl: youtubeLink.trim(),
        videoId: parsedId,
        videoType,
        videoStatus: "pending",
        videoSubmittedAt: Date.now(),
        videoRejectReason: null,
        updatedAt: Date.now(),
      };

      if (selectedListing.kind === "property") {
        await updateProperty(selectedListing.id, payload);
      } else if (selectedListing.kind === "service") {
        await updateService(selectedListing.id, payload);
      } else {
        await updateProduct(selectedListing.id, payload);
      }

      setListings((prev) =>
        prev.map((l) =>
          l.kind === selectedListing.kind && l.id === selectedListing.id
            ? {
                ...l,
                videoUrl: payload.videoUrl,
                videoId: payload.videoId,
                videoType: payload.videoType,
                videoStatus: "pending",
                videoRejectReason: null,
              }
            : l
        )
      );

      setYoutubeLink("");
      setSelectedKey("");
      toast.success("Video submitted! Admin will review and approve it shortly.");
    } catch (err) {
      console.error("Video submit failed:", err);
      toast.error("Failed to submit video. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  }

  if (isLoading || isFetching) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[var(--nexora-surface)]">
        <p className="text-sm text-gray-500">Loading...</p>
      </main>
    );
  }

  const videosSubmitted = listings.filter((l) => l.videoUrl || l.videoStatus);

  return (
    <main className="flex min-h-screen flex-col bg-[var(--nexora-surface)]">
      <Navbar />
      <div className="mx-auto w-full max-w-4xl flex-1 px-4 py-6 pb-16">
        <div className="mb-4">
          <BackButton />
        </div>

        {/* Hero Banner */}
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-indigo-600 via-purple-600 to-pink-600 p-6 sm:p-8 text-white shadow-lg">
          <div className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-white/10 blur-3xl" />
          <div className="relative z-10 flex items-start gap-4">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white/20 backdrop-blur-sm">
              <Film size={28} />
            </div>
            <div>
              <h1 className="text-xl font-extrabold sm:text-2xl">
                Showcase Videos
              </h1>
              <p className="mt-1 max-w-lg text-sm text-white/90">
                Add a short video walkthrough or skill demo to your listing.
                Live action builds trust and gets more WhatsApp clicks.
              </p>
            </div>
          </div>
        </div>

        {/* Rules / Quality control card */}
        <div className="mt-4 rounded-2xl border border-blue-100 bg-white p-4 shadow-sm">
          <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-blue-700">
            <ShieldCheck size={14} /> Quality & Safety Rules
          </p>
          <ul className="mt-2 space-y-1 text-xs text-gray-600">
            <li>• Upload your video on YouTube and set visibility to <strong>Unlisted</strong> (not Private).</li>
            <li>• Show the real property, service, or product — no stock clips or spam.</li>
            <li>• Every video is reviewed by an admin before appearing on your listing.</li>
          </ul>
        </div>

        {/* Upload Form */}
        <form
          onSubmit={handleSubmit}
          className="mt-6 space-y-5 rounded-3xl border border-gray-200 bg-white p-6 shadow-sm"
        >
          <div className="flex items-center gap-2 border-b border-gray-100 pb-4">
            <Upload size={18} className="text-[var(--nexora-primary)]" />
            <h2 className="text-base font-bold text-[var(--nexora-navy)]">
              Submit a Video
            </h2>
          </div>

          {listings.length === 0 ? (
            <div className="rounded-2xl bg-gray-50 p-6 text-center text-sm text-gray-600">
              You don&apos;t have any listings yet.{" "}
              <Link
                href={
                  isLandlord
                    ? "/dashboard/landlord/add-listing"
                    : "/dashboard/provider/add-listing"
                }
                className="font-semibold text-[var(--nexora-primary)] hover:underline"
              >
                Add a listing first →
              </Link>
            </div>
          ) : (
            <>
              {/* Step 1: Pick listing */}
              <div>
                <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-gray-500">
                  1. Choose Listing
                </label>
                <select
                  value={selectedKey}
                  onChange={(e) => setSelectedKey(e.target.value)}
                  disabled={isSubmitting}
                  className="w-full appearance-none rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm text-gray-900 outline-none focus:border-[var(--nexora-primary)] focus:ring-2 focus:ring-[var(--nexora-primary)]/15"
                >
                  <option value="">Select which listing to attach video to...</option>
                  {listings.map((l) => (
                    <option key={`${l.kind}:${l.id}`} value={`${l.kind}:${l.id}`}>
                      [{l.kind.toUpperCase()}] {l.title} — {l.subtitle}
                    </option>
                  ))}
                </select>
              </div>

              {/* Step 2: Pick type */}
              <div>
                <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-gray-500">
                  2. Video Type
                </label>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  {VIDEO_TYPES.map((t) => {
                    const active = videoType === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setVideoType(t.id)}
                        className={`rounded-xl border-2 p-3 text-left text-xs font-semibold transition-all ${
                          active
                            ? "border-[var(--nexora-primary)] bg-blue-50/60 text-[var(--nexora-navy)]"
                            : "border-gray-100 bg-white text-gray-600 hover:border-gray-200"
                        }`}
                      >
                        <span className="text-base">{t.emoji}</span>
                        <p className="mt-1">{t.label}</p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Step 3: YouTube link */}
              <div>
                <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-gray-500">
                  3. Paste YouTube Unlisted Link
                </label>
                <input
                  type="url"
                  value={youtubeLink}
                  onChange={(e) => setYoutubeLink(e.target.value)}
                  placeholder="https://youtu.be/xxxxxxxxxxx or https://youtube.com/shorts/..."
                  disabled={isSubmitting}
                  className="w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm text-gray-900 outline-none focus:border-[var(--nexora-primary)] focus:ring-2 focus:ring-[var(--nexora-primary)]/15"
                />
                {youtubeLink && !parsedId && (
                  <p className="mt-1.5 text-xs font-medium text-red-600">
                    That doesn&apos;t look like a valid YouTube link.
                  </p>
                )}
                {parsedId && (
                  <p className="mt-1.5 text-xs font-medium text-emerald-600">
                    ✓ Valid YouTube video detected — preview below
                  </p>
                )}
              </div>

              {/* Live preview */}
              {parsedId && (
                <div className="max-w-sm">
                  <p className="mb-2 text-xs font-semibold text-gray-500">
                    Preview:
                  </p>
                  <VideoPlayer
                    videoId={parsedId}
                    url={youtubeLink}
                    title={selectedListing?.title || "Video preview"}
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={isSubmitting || !selectedListing || !parsedId}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 py-3 text-sm font-bold text-white shadow-md transition-all hover:opacity-95 disabled:opacity-50"
              >
                <Sparkles size={16} />
                {isSubmitting ? "Submitting for Review..." : "Submit Video for Approval"}
              </button>
            </>
          )}
        </form>

        {/* Submitted Videos List */}
        {videosSubmitted.length > 0 && (
          <section className="mt-8">
            <h2 className="mb-3 text-base font-bold text-[var(--nexora-navy)]">
              Your Submitted Videos ({videosSubmitted.length})
            </h2>
            <div className="space-y-3">
              {videosSubmitted.map((l) => {
                const key = `${l.kind}:${l.id}`;
                return (
                  <div
                    key={key}
                    className="flex flex-col gap-4 rounded-2xl border border-gray-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center"
                  >
                    <div className="w-full sm:w-44 shrink-0">
                      {l.videoId || l.videoUrl ? (
                        <VideoPlayer
                          videoId={l.videoId}
                          url={l.videoUrl}
                          title={l.title}
                        />
                      ) : null}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-full bg-gray-100 px-2 py-0.5 text-[10px] font-bold uppercase text-gray-600">
                          {l.kind}
                        </span>
                        <span className="text-xs font-semibold text-[var(--nexora-navy)]">
                          {getVideoTypeLabel(l.videoType)}
                        </span>
                      </div>
                      <p className="mt-1 truncate text-sm font-bold text-gray-900">
                        {l.title}
                      </p>
                      <p className="text-xs text-gray-500">{l.subtitle}</p>

                      <div className="mt-2 flex flex-wrap items-center gap-2">
                        {l.videoStatus === "pending" && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-700 border border-amber-200">
                            <Clock size={12} /> Pending Admin Review
                          </span>
                        )}
                        {l.videoStatus === "approved" && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-700 border border-emerald-200">
                            <CheckCircle2 size={12} /> Approved — Live on Listing
                          </span>
                        )}
                        {l.videoStatus === "rejected" && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2.5 py-1 text-[11px] font-bold text-red-700 border border-red-200">
                            <XCircle size={12} /> Rejected
                          </span>
                        )}
                      </div>
                      {l.videoStatus === "rejected" && l.videoRejectReason && (
                        <p className="mt-1.5 rounded-lg bg-red-50 px-2.5 py-1.5 text-xs text-red-700">
                          Reason: {l.videoRejectReason}
                        </p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}
      </div>
      <Footer />
    </main>
  );
}