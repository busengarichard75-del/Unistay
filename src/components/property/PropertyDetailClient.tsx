"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { notFound } from "next/navigation";
import { doc, getDoc } from "firebase/firestore";
import { toast } from "sonner";
import {
  ArrowLeft,
  Bed,
  Home,
  Clock,
  MapPin,
  Tag,
  DoorOpen,
  Star,
  Sparkles,
} from "lucide-react";
import { db } from "@/lib/firebase";
import {
  getPropertyById,
  updateProperty,
  getPropertiesByUniversity,
} from "@/services/propertyService";
import { getBookingsByStudent } from "@/services/bookingService";
import { addBooking } from "@/services/bookingService";
import { BookingAuthPrompt } from "@/components/property/BookingAuthPrompt";
import { BookingConfirmationModal } from "@/components/property/BookingConfirmationModal";
import { ImageLightbox } from "@/components/shared/ImageLightbox";
import { RelatedListings } from "@/components/shared/RelatedListings";
import { PropertyCard } from "@/components/property/PropertyCard";
import { useAuth } from "@/lib/AuthContext";
import { Property } from "@/types/property";
import { Booking } from "@/types/booking";
import { useGeolocation } from "@/hooks/useGeolocation";
import { sendPushNotification } from "@/lib/sendPushNotification";
import { createNotification } from "@/services/notificationService";
import { getUniversityShortLabel } from "@/lib/universityLabels";
import { trackDetailView, trackEvent } from "@/lib/analyticsEvents"; // ⭐ GA4
import { hasViewedThisSession } from "@/lib/viewDedup"; // ⭐ Session dedup
import { useRef } from "react";

const PropertyMap = dynamic(
  () => import("@/components/map/PropertyMap").then((mod) => mod.PropertyMap),
  { ssr: false }
);

interface PropertyDetailClientProps {
  id: string;
}

export function PropertyDetailClient({ id }: PropertyDetailClientProps) {
  const { user } = useAuth();
  const userLocation = useGeolocation();

  const [property, setProperty] = useState<Property | null>(null);
  const [isFetching, setIsFetching] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showAuthPrompt, setShowAuthPrompt] = useState(false);
  const [bookingMessage, setBookingMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedBedId, setSubmittedBedId] = useState<string | null>(null);
  const [userBookings, setUserBookings] = useState<Booking[]>([]);

  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [pendingBed, setPendingBed] = useState<{ id: string; type: string } | null>(null);

  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  // ─── Related listings (Pinterest sidebar) ───
  const [related, setRelated] = useState<Property[]>([]);

  // ⭐ GA4: track view_listing once per mount
  const tracked = useRef(false);

  useEffect(() => {
    const fetchProperty = async () => {
      try {
        const data = await getPropertyById(id);
        setProperty(data);
      } catch {
        setError("Failed to load property details. Please try again.");
      } finally {
        setIsFetching(false);
      }
    };
    fetchProperty();
  }, [id]);

  useEffect(() => {
    if (!property || tracked.current) return;
    tracked.current = true;
    // ⭐ GA4: view_listing (property)
    trackDetailView("property", property.id, user, { university: property.universityId });
  }, [property, user]);

  // Fetch related properties once the main property is loaded
  useEffect(() => {
    if (!property || !property.universityId) return;
    let active = true;
    const loadRelated = async () => {
      try {
        const items = await getPropertiesByUniversity(
          property.universityId,
          property.id,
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
  }, [property]);

  useEffect(() => {
    if (property && !isFetching) {
      // ⭐ Session-scoped dedup — count once per visitor per session
      if (hasViewedThisSession("property", property.id)) return;

      const incrementViews = async () => {
        try {
          await updateProperty(property.id, {
            views: (property.views || 0) + 1,
          });
        } catch {
          // Silent fail
        }
      };
      incrementViews();
    }
  }, [property, isFetching]);

  useEffect(() => {
    if (!user) return;
    const fetchBookings = async () => {
      try {
        const bookings = await getBookingsByStudent(user.uid);
        setUserBookings(bookings);
      } catch {
        // Silent fail
      }
    };
    fetchBookings();
  }, [user]);

  if (isFetching) {
    return (
      <main className="mx-auto container-medium py-10">
        <div className="animate-pulse space-y-2">
          <div className="h-8 w-3/4 rounded bg-gray-200" />
          <div className="h-4 w-1/2 rounded bg-gray-200" />
          <div className="h-6 w-1/3 rounded bg-gray-200" />
        </div>
      </main>
    );
  }

  if (error) {
    return (
      <main className="mx-auto container-medium py-10">
        <div className="rounded-2xl bg-red-50 p-6 text-center text-sm text-red-600">
          {error}
        </div>
      </main>
    );
  }

  if (!property) return notFound();

  function getBedTypeLabel(bed: any): string {
    if (bed.type === "Top") return "Top Bunk";
    if (bed.type === "Bottom") return "Bottom Bunk";
    return "Standard Bed";
  }

  function handleBookClick(bedId: string, bedType: string) {
    if (!user || !property) {
      setShowAuthPrompt(true);
      return;
    }
    setPendingBed({ id: bedId, type: bedType });
    setShowConfirmModal(true);
  }

  async function handleConfirmBooking() {
    if (!pendingBed || !user || !property) return;

    setIsSubmitting(true);

    try {
      let studentName = user.email || "Unknown student";
      let studentNumber = "";
      let studentPhone = user.phone || "";

      if (db) {
        try {
          const userSnapshot = await getDoc(doc(db, "users", user.uid));
          if (userSnapshot.exists()) {
            const data = userSnapshot.data();
            studentName = data?.fullName || data?.name || studentName;
            studentNumber = data?.studentNumber || "";
            studentPhone = data?.phone || studentPhone;
          }
        } catch (err) {
          console.warn("Could not fetch user profile:", err);
        }
      }

      const newBookingId = await addBooking({
        studentId: user.uid,
        studentName,
        studentNumber,
        studentPhone,
        landlordId: property.ownerId,
        propertyId: property.id,
        bedSpaceId: pendingBed.id,
        propertyTitle: property.title,
        price: property.price,
        paymentPeriod: property.paymentPeriod,
        status: "requested",
        createdAt: Date.now(),
      });

      // ⭐ GA4: booking_request
      trackEvent({
        action: "booking_request",
        targetId: property.id,
        meta: { university: property.universityId },
      });

      setBookingMessage(
        "Request sent! The landlord will review and approve your booking. The bed remains available until approved."
      );

      try {
        await sendPushNotification({
          userId: property.ownerId,
          title: "New Booking Request! 🏠",
          body: `${studentName} requested to book "${property.title}"`,
          url: "/dashboard/landlord",
        });
      } catch (pushErr) {
        console.warn("Push notification failed (non-critical):", pushErr);
      }

      try {
        await createNotification(property.ownerId, {
          title: "New Booking Request",
          body: `${studentName} requested to book "${property.title}"`,
          type: "booking_requested",
          link: "/dashboard/landlord",
        });
      } catch (notifErr) {
        console.warn("In-app notification failed (non-critical):", notifErr);
      }

      if (newBookingId) {
        fetch("/api/send-email", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            bookingId: newBookingId,
            type: "booking_requested",
          }),
        }).catch(() => {});
      }

      toast.success("Booking request sent successfully!");

      setShowConfirmModal(false);
      setPendingBed(null);
    } catch (err) {
      console.error("Booking error:", err);
      toast.error(
        err instanceof Error
          ? err.message
          : "Failed to send booking request. Please try again."
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  function handleCloseModal() {
    if (isSubmitting) return;
    setShowConfirmModal(false);
    setPendingBed(null);
  }

  const images = property.imageUrls?.length
    ? property.imageUrls
    : property.imageUrl
    ? [property.imageUrl]
    : [];

  const hasCoordinates =
    property.latitude !== undefined && property.longitude !== undefined;

  const isLandlord = user && property.ownerId === user.uid;
  const isAdmin =
    user?.email &&
    ["admin@unistay.com", "busengarichard75@gmail.com"].includes(user.email);
  const hasConfirmedBooking = userBookings.some(
    (booking) =>
      booking.propertyId === property.id && booking.status === "confirmed"
  );

  const showMap = hasCoordinates && (isLandlord || isAdmin || hasConfirmedBooking);

  const defaultCenter: [number, number] =
    userLocation.latitude && userLocation.longitude
      ? [userLocation.latitude, userLocation.longitude]
      : hasCoordinates
      ? [property.latitude!, property.longitude!]
      : [-15.3875, 28.3228];

  const customAmenities = property.additionalAmenities || [];
  const hasRooms = property.rooms && property.rooms.length > 0;
  const isVerified = property.verificationStatus === "approved";

  const uniLabel = property.universityId
    ? getUniversityShortLabel(property.universityId)
    : undefined;
  const relatedTitle = uniLabel
    ? `More near ${uniLabel}`
    : "More nearby";
  const relatedSeeAllHref = property.universityId
    ? `/?uni=${property.universityId}`
    : "/";

  return (
    <main className="min-h-screen bg-[var(--nexora-surface)] py-6">
      <div className="container-medium">
        <Link
          href="/"
          className="mb-4 inline-flex items-center gap-2 text-sm font-medium text-gray-600 hover:text-[var(--nexora-navy)] transition-colors"
        >
          <ArrowLeft size={18} />
          Back to Home
        </Link>

        <div
          className={
            related.length > 0
              ? "grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_340px]"
              : "grid grid-cols-1 gap-6"
          }
        >
          <div className="min-w-0">
            {images.length > 0 && (
              <div className="mb-6">
                {images.length === 1 ? (
                  <button
                    type="button"
                    onClick={() => setLightboxIndex(0)}
                    className="block w-full overflow-hidden rounded-xl"
                  >
                    <img
                      src={images[0]}
                      alt={property.title}
                      className="h-40 w-full object-cover transition-transform duration-300 hover:scale-[1.02]"
                    />
                  </button>
                ) : (
                  <div
                    className={`grid gap-2 ${
                      images.length === 2 ? "grid-cols-2" : "grid-cols-3"
                    }`}
                  >
                    {images.map((url, index) => (
                      <button
                        key={index}
                        type="button"
                        onClick={() => setLightboxIndex(index)}
                        className="relative overflow-hidden rounded-xl"
                      >
                        <img
                          src={url}
                          alt={`${property.title} - ${index + 1}`}
                          className="h-40 w-full object-cover transition-transform duration-300 hover:scale-[1.03]"
                        />
                        {index === 0 && (
                          <span className="pointer-events-none absolute bottom-2 left-2 rounded bg-black/60 px-2 py-0.5 text-[10px] font-medium text-white">
                            Main
                          </span>
                        )}
                        {index === images.length - 1 && images.length > 1 && (
                          <span className="pointer-events-none absolute bottom-2 right-2 rounded bg-black/60 px-2 py-0.5 text-[10px] font-medium text-white">
                            +{images.length - 1}
                          </span>
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            <div className="card-premium p-6">
              <div className="flex items-start justify-between">
                <div>
                  <h1 className="text-2xl font-bold text-[var(--nexora-text-primary)]">
                    {property.title}
                  </h1>
                  <p className="mt-1 text-sm text-[var(--nexora-text-secondary)]">
                    {property.location}
                  </p>
                  <p className="mt-2 text-xl font-bold text-[var(--nexora-text-primary)]">
                    K{property.price.toLocaleString()}
                    <span className="text-sm font-normal text-[var(--nexora-text-secondary)]">
                      {property.paymentPeriod === "termly" ? " / term" : " / month"}
                    </span>
                  </p>
                </div>
                {isVerified && (
                  <div className="shrink-0 ml-4 flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1.5 border border-blue-200">
                    <Star size={16} className="fill-blue-600 text-blue-600" />
                    <span className="text-xs font-medium text-blue-700">
                      Peza Verified
                    </span>
                  </div>
                )}
              </div>
            </div>

            {customAmenities.length > 0 && (
              <div className="mt-4 card-premium p-4 bg-blue-50/30 border border-blue-100">
                <div className="flex items-center gap-2 mb-2">
                  <Tag size={16} className="text-[var(--nexora-primary)]" />
                  <h3 className="text-sm font-semibold text-[var(--nexora-text-primary)]">
                    Additional Amenities
                  </h3>
                </div>
                <div className="flex flex-wrap gap-2">
                  {customAmenities.map((amenity, index) => (
                    <span
                      key={index}
                      className="rounded-full bg-white px-3 py-1.5 text-xs font-medium text-gray-700 shadow-sm border border-gray-200"
                    >
                      {amenity}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {showMap ? (
              <div className="mt-6 card-premium p-4">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-sm font-semibold text-[var(--nexora-text-primary)] flex items-center gap-2">
                    <MapPin size={16} className="text-[var(--nexora-primary)]" />
                    Property Location
                  </h3>
                  <a
                    href={`https://www.google.com/maps?q=${property.latitude},${property.longitude}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs font-medium text-[var(--nexora-primary)] hover:underline flex items-center gap-1"
                  >
                    Open Directions
                    <span className="text-xs">↗</span>
                  </a>
                </div>
                <PropertyMap
                  latitude={property.latitude}
                  longitude={property.longitude}
                  height="200px"
                  selectable={false}
                  defaultCenter={defaultCenter}
                />
                <p className="mt-2 text-xs text-gray-400">
                  📍 {property.latitude?.toFixed(6)}, {property.longitude?.toFixed(6)}
                </p>
              </div>
            ) : (
              hasCoordinates && (
                <div className="mt-6 rounded-xl bg-gray-50 p-4 text-center text-sm text-gray-500 border border-gray-200">
                  <MapPin size={16} className="inline mr-2 text-gray-400" />
                  Exact location will be available after your booking is confirmed.
                </div>
              )
            )}

            <div className="mt-6">
              <h2 className="mb-3 text-lg font-semibold text-[var(--nexora-text-primary)]">
                Bed Spaces
              </h2>

              {bookingMessage && (
                <div className="mb-4 flex items-start gap-2 rounded-lg bg-blue-50 p-3 text-sm text-blue-700">
                  <Clock size={16} className="shrink-0 mt-0.5" />
                  <span>{bookingMessage}</span>
                </div>
              )}

              {hasRooms ? (
                <div className="space-y-4">
                  {property.rooms!.map((room) => (
                    <div key={room.id} className="rounded-xl bg-white p-4 shadow-sm">
                      <div className="flex items-center gap-2 mb-2">
                        <DoorOpen size={16} className="text-[var(--nexora-primary)]" />
                        <h3 className="text-sm font-semibold text-gray-800">
                          {room.name}
                        </h3>
                        <span className="text-xs text-gray-400 ml-1">
                          ({room.bedSpaces.length} beds)
                        </span>
                      </div>
                      <div className="space-y-2">
                        {room.bedSpaces.map((bed) => {
                          const isAvailable = bed.isAvailable;
                          const isDisabled = !isAvailable || isSubmitting;

                          return (
                            <div
                              key={bed.id}
                              className="flex items-center justify-between rounded-lg border border-gray-100 p-3 hover:bg-gray-50 transition"
                            >
                              <div className="flex items-center gap-3">
                                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--nexora-primary-light)] text-[var(--nexora-navy)]">
                                  <Bed size={14} />
                                </div>
                                <div>
                                  <p className="text-sm font-medium text-gray-900">
                                    {getBedTypeLabel(bed)}
                                  </p>
                                  <span
                                    className={`text-xs ${
                                      isAvailable ? "text-green-600" : "text-red-500"
                                    }`}
                                  >
                                    {isAvailable ? "Available" : "Occupied"}
                                  </span>
                                </div>
                              </div>

                              <button
                                disabled={isDisabled}
                                onClick={() =>
                                  handleBookClick(bed.id, getBedTypeLabel(bed))
                                }
                                className={`rounded-full px-4 py-1.5 text-sm font-medium text-white transition-all ${
                                  isAvailable && !isDisabled
                                    ? "bg-[var(--nexora-primary)] hover:bg-[var(--nexora-primary-hover)] hover:shadow-md"
                                    : "cursor-not-allowed bg-gray-300"
                                }`}
                              >
                                {isAvailable ? "Request Bed" : "Unavailable"}
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="space-y-3">
                  {property.bedSpaces?.map((bed) => {
                    const isAvailable = bed.isAvailable;
                    const isDisabled = !isAvailable || isSubmitting;

                    return (
                      <div
                        key={bed.id}
                        className="flex items-center justify-between rounded-xl bg-white p-4 shadow-sm transition-shadow hover:shadow-md"
                      >
                        <div className="flex items-center gap-3">
                          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--nexora-primary-light)] text-[var(--nexora-navy)]">
                            <Bed size={18} />
                          </div>
                          <div>
                            <p className="text-sm font-medium text-gray-900">
                              {getBedTypeLabel(bed)}
                            </p>
                            <span
                              className={`text-xs ${
                                isAvailable ? "text-green-600" : "text-red-500"
                              }`}
                            >
                              {isAvailable ? "Available" : "Occupied"}
                            </span>
                          </div>
                        </div>

                        <button
                          disabled={isDisabled}
                          onClick={() =>
                            handleBookClick(bed.id, getBedTypeLabel(bed))
                          }
                          className={`rounded-full px-5 py-2 text-sm font-medium text-white transition-all ${
                            isAvailable && !isDisabled
                              ? "bg-[var(--nexora-primary)] hover:bg-[var(--nexora-primary-hover)] hover:shadow-md"
                              : "cursor-not-allowed bg-gray-300"
                          }`}
                        >
                          {isAvailable ? "Request Bed" : "Unavailable"}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {related.length === 0 && (
              <div className="mt-8 text-center">
                <Link
                  href="/"
                  className="inline-flex items-center gap-2 text-sm font-medium text-[var(--nexora-primary)] hover:underline"
                >
                  <Home size={16} />
                  Browse more properties
                </Link>
              </div>
            )}
          </div>

          {related.length > 0 && (
            <RelatedListings
              title={relatedTitle}
              subtitle="Similar rooms on Peza"
              count={related.length}
              seeAllHref={relatedSeeAllHref}
              seeAllLabel="Browse all"
              icon={<Sparkles size={16} />}
            >
              {related.map((p) => (
                <PropertyCard key={p.id} property={p} compact />
              ))}
            </RelatedListings>
          )}
        </div>
      </div>

      <BookingConfirmationModal
        isOpen={showConfirmModal}
        onClose={handleCloseModal}
        onConfirm={handleConfirmBooking}
        property={
          property
            ? {
                title: property.title,
                location: property.location,
                price: property.price,
                paymentPeriod: property.paymentPeriod,
              }
            : null
        }
        bedType={pendingBed?.type || "Standard Bed"}
        isSubmitting={isSubmitting}
      />

      <ImageLightbox
        images={images}
        initialIndex={lightboxIndex ?? 0}
        isOpen={lightboxIndex !== null}
        onClose={() => setLightboxIndex(null)}
        alt={property.title}
      />

      {showAuthPrompt && (
        <BookingAuthPrompt onClose={() => setShowAuthPrompt(false)} />
      )}
    </main>
  );
}