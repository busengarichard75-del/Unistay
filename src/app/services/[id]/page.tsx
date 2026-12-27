// src/app/services/[id]/page.tsx
"use client";

import { useEffect, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import dynamic from "next/dynamic";
import { Navbar } from "@/components/navbar/Navbar";
import { Footer } from "@/components/footer/Footer";
import { getServiceById, getServicesByCategory } from "@/services/serviceService";
import {
  Service,
  SERVICE_CATEGORIES,
  AVAILABILITY_DAY_LABELS,
  PAYMENT_METHOD_LABELS,
  AvailabilityDay,
  isServiceFree,
} from "@/types/service";
import { getUniversityFullName, getUniversityShortLabel } from "@/lib/universityLabels";
import { trackListing } from "@/lib/trackListing";
import { optimizeCardImage } from "@/lib/imageUrl";
import { useAuth } from "@/lib/AuthContext";
import { ReportButton } from "@/components/shared/ReportButton";
import { ShareButton } from "@/components/shared/ShareButton";
import { RelatedListings } from "@/components/shared/RelatedListings";
import { LoginRequiredModal } from "@/components/shared/LoginRequiredModal";
import { ImageGallery } from "@/components/shared/ImageGallery";
import { ReviewList } from "@/components/shared/ReviewList";
import { ServiceCard } from "@/components/services/ServiceCard";
import { BookingModal } from "@/components/services/BookingModal";
import { VideoSection } from "@/components/video/VideoSection";
import { trackDetailView, trackWhatsAppClick } from "@/lib/analyticsEvents";
import {
  ArrowLeft,
  MapPin,
  Eye,
  ShieldCheck,
  Clock,
  CreditCard,
  Globe,
  Store,
  ChevronRight,
  Gift,
  Sparkles,
  CalendarDays,
} from "lucide-react";

const ImageLightbox = dynamic(
  () => import("@/components/shared/ImageLightbox").then((mod) => mod.ImageLightbox),
  { ssr: false }
);

export default function ServiceDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { user } = useAuth();
  const id = params?.id;

  const [service, setService] = useState<Service | null>(null);
  const [isFetching, setIsFetching] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [related, setRelated] = useState<Service[]>([]);
  const [showLoginModal, setShowLoginModal] = useState(false);
  const [showBookingModal, setShowBookingModal] = useState(false);
  const tracked = useRef(false);

  useEffect(() => {
    if (!id) return;
    const load = async () => {
      try {
        const data = await getServiceById(id);
        if (!data) setNotFound(true);
        else setService(data);
      } catch {
        setNotFound(true);
      } finally {
        setIsFetching(false);
      }
    };
    load();
  }, [id]);

  useEffect(() => {
    if (!id || tracked.current || !service || service.adminHidden) return;
    tracked.current = true;
    trackListing("service", id, "views");
    trackDetailView("service", id, user, { university: service.universityId });
  }, [id, service, user]);

  useEffect(() => {
    if (!service) return;
    let active = true;
    const loadRelated = async () => {
      try {
        const items = await getServicesByCategory(
          service.category,
          service.id,
          service.universityId,
          8
        );
        if (active) setRelated(items);
      } catch {
        // silent
      }
    };
    loadRelated();
    return () => {
      active = false;
    };
  }, [service]);

  if (isFetching) {
    return (
      <main className="flex min-h-screen flex-col bg-[var(--nexora-surface)]">
        <Navbar />
        <div className="container-medium py-10">
          <div className="animate-pulse space-y-3">
            <div className="h-8 w-3/4 rounded bg-gray-200" />
            <div className="h-40 w-full rounded-xl bg-gray-200" />
            <div className="h-4 w-1/2 rounded bg-gray-200" />
          </div>
        </div>
        <Footer />
      </main>
    );
  }

  if (notFound || !service) {
    return (
      <main className="flex min-h-screen flex-col bg-[var(--nexora-surface)]">
        <Navbar />
        <div className="container-medium py-16 text-center">
          <p className="text-sm text-gray-500">Service not found.</p>
          <button
            onClick={() => router.push("/services")}
            className="mt-4 text-sm font-medium text-[var(--nexora-primary)] hover:underline"
          >
            ← Back to Services
          </button>
        </div>
        <Footer />
      </main>
    );
  }

  const cat = SERVICE_CATEGORIES.find((c) => c.id === service.category);
  const rawImages = service.imageUrls || [];
  const images = rawImages.map((u) => optimizeCardImage(u));
  const isInactive = service.status !== "available";
  const isFree = isServiceFree(service);

  const videoData = service as any;
  const isOwner = !!user && user.uid === service.ownerId;

  const avail = service.availability;
  const availDaysLabel = avail?.days?.length
    ? avail.days.length === 7
      ? "Every day"
      : avail.days.map((d) => AVAILABILITY_DAY_LABELS[d as AvailabilityDay]).join(", ")
    : null;
  const availHoursLabel = avail?.from && avail?.to ? `${avail.from}–${avail.to}` : null;
  const availModeLabel =
    avail?.mode === "walk_in" ? "Walk-in" :
    avail?.mode === "appointment" ? "By appointment" :
    avail?.mode === "both" ? "Walk-in & appointment" : null;

  const priceLabel =
    service.priceType === "from" && service.priceFrom
      ? `From K${service.priceFrom.toLocaleString()}`
      : service.priceType === "contact"
      ? "Contact for price"
      : null;

  const handleBookService = () => {
    if (!user) {
      setShowLoginModal(true);
      return;
    }
    trackListing("service", service.id, "whatsappClicks");
    trackWhatsAppClick("service", service.id, user, { university: service.universityId });
    setShowBookingModal(true);
  };

  return (
    <main className="flex min-h-screen flex-col bg-[var(--nexora-surface)]">
      <Navbar />

      <div className="container-medium py-6">
        <button
          onClick={() => router.back()}
          className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-gray-500 hover:text-[var(--nexora-navy)]"
        >
          <ArrowLeft size={16} />
          Back
        </button>

        <div
          className={
            related.length > 0
              ? "grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_340px]"
              : "grid grid-cols-1 gap-6"
          }
        >
          <div className="min-w-0">
            {images.length > 0 && (
              <ImageGallery
                images={images}
                alt={service.title}
                onImageClick={(idx) => setLightboxIndex(idx)}
              />
            )}

            {/* ⭐ Showcase Video */}
            <VideoSection
              videoUrl={videoData.videoUrl}
              videoId={videoData.videoId}
              videoType={videoData.videoType}
              videoStatus={videoData.videoStatus}
              videoRejectReason={videoData.videoRejectReason}
              isOwner={isOwner}
              title={service.title}
            />

            <div className="card-premium p-6 sm:p-8">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    {cat && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-3 py-1 text-xs font-bold text-[var(--nexora-primary)]">
                        {cat.icon} {cat.label}
                      </span>
                    )}
                    {service.isOnline && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-cyan-50 px-3 py-1 text-xs font-bold text-cyan-700">
                        <Globe size={12} /> Online
                      </span>
                    )}
                    {isFree && !isInactive && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-emerald-500 to-green-600 px-3 py-1 text-xs font-bold text-white shadow-sm">
                        <Gift size={12} /> FREE
                      </span>
                    )}
                  </div>
                  <h1 className="mt-3 text-2xl font-bold text-[var(--nexora-navy)] sm:text-3xl">
                    {service.title}
                  </h1>

                  {isFree ? (
                    <div className="mt-4 flex items-center gap-3">
                      <span className="text-4xl font-extrabold text-emerald-600">🎁 FREE</span>
                    </div>
                  ) : priceLabel ? (
                    <p className="mt-4 text-4xl font-extrabold text-red-600 tracking-tight">
                      {priceLabel}
                    </p>
                  ) : null}

                  <div className="mt-6 flex flex-col gap-3 sm:flex-row">
                    {!isInactive && (
                      <button
                        type="button"
                        onClick={handleBookService}
                        className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[var(--nexora-navy)] to-indigo-900 py-3.5 text-sm font-bold text-white shadow-lg transition-transform hover:scale-[1.02] active:scale-95"
                      >
                        <CalendarDays size={18} />
                        {isFree ? "Claim Free Service" : "Book Appointment"}
                      </button>
                    )}
                  </div>

                  <p className="mt-5 flex items-center gap-1.5 text-sm text-gray-500">
                    <MapPin size={14} className="shrink-0" />
                    {service.location}
                  </p>
                  <p className="mt-1 text-xs text-gray-400">
                    {getUniversityFullName(service.universityId)}
                  </p>
                </div>

                {isInactive && (
                  <span className="rounded-full bg-gray-100 px-4 py-1.5 text-sm font-semibold text-gray-600">
                    Currently unavailable
                  </span>
                )}
              </div>

              {(availDaysLabel ||
                availHoursLabel ||
                availModeLabel ||
                (!isFree && (service.paymentMethods?.length ?? 0) > 0)) && (
                <div className="mt-6 flex flex-wrap items-center gap-2 border-t border-gray-100 pt-5">
                  {(availDaysLabel || availHoursLabel) && (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-gray-50 px-3 py-1.5 text-xs text-gray-700">
                      <Clock size={12} />
                      {[availDaysLabel, availHoursLabel].filter(Boolean).join(" · ")}
                    </span>
                  )}
                  {availModeLabel && (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-gray-50 px-3 py-1.5 text-xs text-gray-700">
                      {availModeLabel}
                    </span>
                  )}
                  {!isFree &&
                    service.paymentMethods?.map((m) => (
                      <span
                        key={m}
                        className="inline-flex items-center gap-1.5 rounded-full bg-gray-50 px-3 py-1.5 text-xs text-gray-700"
                      >
                        <CreditCard size={12} /> {PAYMENT_METHOD_LABELS[m]}
                      </span>
                    ))}
                </div>
              )}

              <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-gray-100 pt-5">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-gray-50 px-3 py-1.5 text-xs text-gray-600">
                  <Eye size={12} /> {service.views || 0} views
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-green-50 px-3 py-1.5 text-xs text-green-700">
                  <ShieldCheck size={12} /> Verified Provider
                </span>
              </div>

              <div className="mt-5 flex items-center gap-3 rounded-xl border border-gray-100 bg-gray-50/60 px-4 py-3 transition-colors hover:border-[var(--nexora-primary)]/40 hover:bg-blue-50/40">
                <Link
                  href={`/provider/${service.ownerId}`}
                  className="group flex min-w-0 flex-1 items-center gap-3"
                >
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--nexora-navy)] text-white">
                    <Store size={16} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs text-gray-500">Sold by</p>
                    <p className="truncate text-sm font-semibold text-[var(--nexora-navy)] group-hover:underline">
                      View provider profile
                    </p>
                  </div>
                  <ChevronRight size={16} className="shrink-0 text-gray-400" />
                </Link>
              </div>
            </div>

            <div className="mt-4 flex items-center justify-between rounded-2xl bg-white px-5 py-4 shadow-sm border border-gray-100">
              <span className="text-sm font-semibold text-gray-700">Share this service</span>
              <div className="flex items-center gap-3">
                <ShareButton targetType="service" targetTitle={service.title} />
                <div className="h-4 w-px bg-gray-200"></div>
                <ReportButton
                  targetType="service"
                  targetId={service.id}
                  targetTitle={service.title}
                  targetOwnerId={service.ownerId}
                />
              </div>
            </div>

            <div className="card-premium mt-4 p-6">
              <h2 className="mb-3 text-sm font-bold uppercase tracking-wider text-gray-400">
                About this service
              </h2>
              <p className="whitespace-pre-wrap text-[15px] leading-relaxed text-gray-700">
                {service.description}
              </p>
            </div>

            {/* ⭐ Reviews & Ratings */}
            <ReviewList
              targetType="service"
              targetId={service.id}
              targetOwnerId={service.ownerId}
              ratingsEnabled={service.ratingsEnabled !== false}
              ratingCount={service.ratingCount || 0}
              ratingSum={service.ratingSum || 0}
            />
          </div>

          {related.length > 0 && (
            <RelatedListings
              title={`More ${cat?.label || "services"}`}
              subtitle={`near ${getUniversityShortLabel(service.universityId)}`}
              count={related.length}
              seeAllHref={`/services?cat=${service.category}`}
              seeAllLabel="See all"
              icon={<Sparkles size={16} />}
            >
              {related.map((s) => (
                <ServiceCard key={s.id} service={s} />
              ))}
            </RelatedListings>
          )}
        </div>
      </div>

      {lightboxIndex !== null && (
        <ImageLightbox
          images={images}
          initialIndex={lightboxIndex}
          isOpen={lightboxIndex !== null}
          onClose={() => setLightboxIndex(null)}
          alt={service.title}
        />
      )}

      <LoginRequiredModal
        isOpen={showLoginModal}
        onClose={() => setShowLoginModal(false)}
        title="Sign in to contact"
        subtitle="Create a free Peza account to book this service."
      />

      <BookingModal
        isOpen={showBookingModal}
        onClose={() => setShowBookingModal(false)}
        service={service}
        user={user}
      />

      <Footer />
    </main>
  );
}