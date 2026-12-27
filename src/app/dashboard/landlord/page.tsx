"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  Plus, Trash2, Check, X, Pencil, Eye, Search, LayoutGrid, Calendar, Clock,
  Home, MapPin, Star, ChevronRight, Bed, EyeOff, Eye as EyeIcon, Users, Star as StarIcon,
} from "lucide-react";
import { toast } from "sonner";
import { useRequireAuth } from "@/hooks/useRequireAuth";
import { getPropertiesByOwner, deleteProperty, getPropertyById, updateProperty } from "@/services/propertyService";
import { getBookingsForLandlord, updateBookingStatus } from "@/services/bookingService";
import { generateBookingConfirmationData } from "@/lib/bookingConfirmation";
import { Property } from "@/types/property";
import { Booking } from "@/types/booking";
import { BackButton } from "@/components/ui/BackButton";
import { isBoosted, getBoostDaysRemaining } from "@/lib/boostService";
import { PageTransition } from "@/components/PageTransition";
import { sendPushNotification } from "@/lib/sendPushNotification";
import { getExpiryTimestamp } from "@/lib/bookingExpiration";
import { createNotification } from "@/services/notificationService";
import { LandlordHero } from "@/components/landlord/LandlordHero";
import { LandlordOnboardingModal } from "@/components/landlord/LandlordOnboardingModal";

const PAGE_SIZE = 6;

type BookingStatusFilter = "all" | "requested" | "approved" | "confirmed" | "rejected";

export default function LandlordDashboardPage() {
  const { user, isLoading } = useRequireAuth("landlord");
  const [listings, setListings] = useState<Property[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [isFetching, setIsFetching] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<"listings" | "bookings" | "requests">("listings");
  const [searchTerm, setSearchTerm] = useState("");
  const [visibleListings, setVisibleListings] = useState(PAGE_SIZE);
  const [visibleBookings, setVisibleBookings] = useState(PAGE_SIZE);
  const [visibleRequests, setVisibleRequests] = useState(PAGE_SIZE);
  const [bookingStatusFilter, setBookingStatusFilter] = useState<BookingStatusFilter>("all");

  const [boostModalOpen, setBoostModalOpen] = useState(false);
  const [boostPropertyId, setBoostPropertyId] = useState<string | null>(null);
  const [boostPropertyTitle, setBoostPropertyTitle] = useState("");

  const [expandedProperties, setExpandedProperties] = useState<Record<string, boolean>>({});
  const [isTogglingOccupancy, setIsTogglingOccupancy] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const totalListings = listings.length;
  const totalAvailableBeds = listings.reduce((acc, p) => {
    const beds = p.bedSpaces || [];
    return acc + beds.filter((b) => b.isAvailable).length;
  }, 0);
  const pendingRequests = bookings.filter((b) => b.status === "requested").length;
  const totalBookings = bookings.length;

  useEffect(() => {
    setVisibleListings(PAGE_SIZE);
    setVisibleBookings(PAGE_SIZE);
    setVisibleRequests(PAGE_SIZE);
  }, [activeTab, searchTerm, bookingStatusFilter]);

  useEffect(() => {
    if (!user) return;
    const fetchData = async () => {
      try {
        const [propertiesData, bookingsData] = await Promise.all([
          getPropertiesByOwner(user.uid),
          getBookingsForLandlord(user.uid),
        ]);
        setListings(propertiesData);
        setBookings(bookingsData);
        setError(null);
      } catch {
        setError("Failed to load your dashboard. Please try again.");
      } finally {
        setIsFetching(false);
      }
    };
    fetchData();
  }, [user]);

  async function handleDelete(id: string) {
    if (!window.confirm("Delete this listing? This cannot be undone.")) return;
    setBusyId(id);
    try {
      await deleteProperty(id);
      setListings((prev) => prev.filter((l) => l.id !== id));
      toast.success("Listing deleted successfully.");
    } catch {
      toast.error("Failed to delete listing. Please try again.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleToggleActive(property: Property) {
    setBusyId(property.id);
    try {
      const newActive = !property.isActive;
      await updateProperty(property.id, { isActive: newActive });
      setListings((prev) =>
        prev.map((p) => (p.id === property.id ? { ...p, isActive: newActive } : p))
      );
      toast.success(newActive ? "Listing activated." : "Listing deactivated.");
    } catch {
      toast.error("Failed to update listing status.");
    } finally {
      setBusyId(null);
    }
  }

  // ⭐ NEW: ratings toggle per listing
  async function handleToggleRatings(property: Property) {
    setBusyId(property.id);
    try {
      const next = !(property.ratingsEnabled !== false);
      await updateProperty(property.id, { ratingsEnabled: next });
      setListings((prev) =>
        prev.map((p) => (p.id === property.id ? { ...p, ratingsEnabled: next } : p))
      );
      toast.success(
        next ? "Reviews enabled for this listing" : "Reviews hidden for this listing"
      );
    } catch {
      toast.error("Failed to update ratings setting");
    } finally {
      setBusyId(null);
    }
  }

  async function handleApprove(booking: Booking) {
    try {
      const property = await getPropertyById(booking.propertyId);
      if (property) {
        const updatedBedSpaces = (property.bedSpaces ?? []).map((bed) =>
          bed.id === booking.bedSpaceId ? { ...bed, isAvailable: false } : bed
        );
        await updateProperty(property.id, { bedSpaces: updatedBedSpaces });
      }
      let updatePayload: any = { status: "approved" };
      if (booking.status === "requested") {
        const confirmationData = await generateBookingConfirmationData();
        updatePayload = {
          ...updatePayload,
          confirmationId: confirmationData.confirmationId,
          confirmationCode: confirmationData.confirmationCode,
          verificationToken: confirmationData.verificationToken,
          approvedAt: confirmationData.approvedAt,
          approvalExpiresAt: getExpiryTimestamp(),
        };
      }
      await updateBookingStatus(booking.id, updatePayload);
      setBookings((prev) =>
        prev.map((b) =>
          b.id === booking.id
            ? {
                ...b,
                status: "approved",
                ...(booking.status === "requested" && {
                  confirmationId: updatePayload.confirmationId,
                  confirmationCode: updatePayload.confirmationCode,
                  verificationToken: updatePayload.verificationToken,
                  approvedAt: updatePayload.approvedAt,
                  approvalExpiresAt: updatePayload.approvalExpiresAt,
                }),
              }
            : b
        )
      );

      await sendPushNotification({
        userId: booking.studentId,
        title: "✅ Booking Approved!",
        body: `Your booking at "${booking.propertyTitle}" has been approved by the landlord. You have 48 hours to confirm.`,
        url: "/dashboard/student",
      });

      await createNotification(booking.studentId, {
        title: "Booking Approved ✅",
        body: `Your booking at "${booking.propertyTitle}" has been approved. You have 48 hours to confirm.`,
        type: "booking_approved",
        link: "/dashboard/student",
      });

      fetch("/api/send-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bookingId: booking.id, type: "booking_approved" }),
      }).catch(() => {});

      toast.success("Booking approved successfully!");
    } catch {
      toast.error("Failed to approve booking. Please try again.");
    }
  }

  async function handleReject(booking: Booking) {
    if (!window.confirm("Reject this booking request?")) return;
    try {
      const property = await getPropertyById(booking.propertyId);
      if (property) {
        const updatedBedSpaces = (property.bedSpaces ?? []).map((bed) =>
          bed.id === booking.bedSpaceId ? { ...bed, isAvailable: true } : bed
        );
        await updateProperty(property.id, { bedSpaces: updatedBedSpaces });
      }
      await updateBookingStatus(booking.id, { status: "rejected" });
      setBookings((prev) =>
        prev.map((b) => (b.id === booking.id ? { ...b, status: "rejected" } : b))
      );

      await sendPushNotification({
        userId: booking.studentId,
        title: "❌ Booking Rejected",
        body: `Your booking request for "${booking.propertyTitle}" was rejected by the landlord.`,
        url: "/dashboard/student",
      });

      await createNotification(booking.studentId, {
        title: "Booking Rejected ❌",
        body: `Your booking request for "${booking.propertyTitle}" was rejected by the landlord.`,
        type: "booking_rejected",
        link: "/dashboard/student",
      });

      fetch("/api/send-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bookingId: booking.id, type: "booking_rejected" }),
      }).catch(() => {});

      toast.success("Booking rejected successfully.");
    } catch {
      toast.error("Failed to reject booking. Please try again.");
    }
  }

  const openBoostModal = (property: Property) => {
    setBoostPropertyId(property.id);
    setBoostPropertyTitle(property.title);
    setBoostModalOpen(true);
  };

  const closeBoostModal = () => {
    setBoostModalOpen(false);
    setBoostPropertyId(null);
    setBoostPropertyTitle("");
  };

  const togglePropertyExpand = (propertyId: string) => {
    setExpandedProperties((prev) => ({ ...prev, [propertyId]: !prev[propertyId] }));
  };

  const handleToggleOccupancy = async (propertyId: string, bedSpaceId: string, roomIndex?: number) => {
    setIsTogglingOccupancy(bedSpaceId);
    try {
      const property = listings.find((p) => p.id === propertyId);
      if (!property) return;

      let updatedProperty = { ...property };

      if (property.rooms && property.rooms.length > 0) {
        const updatedRooms = property.rooms.map((room, idx) => {
          if (roomIndex !== undefined && idx === roomIndex) {
            const updatedBedSpaces = room.bedSpaces.map((bed) =>
              bed.id === bedSpaceId ? { ...bed, isAvailable: !bed.isAvailable } : bed
            );
            return { ...room, bedSpaces: updatedBedSpaces };
          }
          return room;
        });
        updatedProperty.rooms = updatedRooms;
        updatedProperty.bedSpaces = updatedRooms.flatMap((r) => r.bedSpaces);
      } else {
        updatedProperty.bedSpaces = (property.bedSpaces || []).map((bed) =>
          bed.id === bedSpaceId ? { ...bed, isAvailable: !bed.isAvailable } : bed
        );
      }

      await updateProperty(propertyId, {
        bedSpaces: updatedProperty.bedSpaces,
        rooms: updatedProperty.rooms,
      });

      setListings((prev) => prev.map((p) => (p.id === propertyId ? updatedProperty : p)));
      toast.success("Bed space updated successfully!");
    } catch {
      toast.error("Failed to update occupancy.");
    } finally {
      setIsTogglingOccupancy(null);
    }
  };

  const requestedBookings = bookings.filter((b) => b.status === "requested");

  const filterBySearch = <T extends Property | Booking>(
    items: T[],
    term: string,
    searchKeys: (keyof T)[]
  ): T[] => {
    if (!term.trim()) return items;
    const query = term.toLowerCase().trim();
    return items.filter((item) =>
      searchKeys.some((key) => {
        const value = item[key];
        return typeof value === "string" && value.toLowerCase().includes(query);
      })
    );
  };

  const filterBookingsByStatus = (items: Booking[], filter: BookingStatusFilter) => {
    if (filter === "all") return items;
    return items.filter((b) => b.status === filter);
  };

  const filteredListings = filterBySearch(listings, searchTerm, ["title", "location"]);
  const filteredBookings = filterBySearch(
    filterBookingsByStatus(bookings, bookingStatusFilter),
    searchTerm,
    ["propertyTitle", "studentName"]
  );
  const filteredRequests = filterBySearch(requestedBookings, searchTerm, ["propertyTitle", "studentName"]);

  const paginatedListings = filteredListings.slice(0, visibleListings);
  const paginatedBookings = filteredBookings.slice(0, visibleBookings);
  const paginatedRequests = filteredRequests.slice(0, visibleRequests);

  const hasMoreListings = filteredListings.length > visibleListings;
  const hasMoreBookings = filteredBookings.length > visibleBookings;
  const hasMoreRequests = filteredRequests.length > visibleRequests;

  const stats = {
    listings: listings.length,
    bookings: bookings.length,
    requests: requestedBookings.length,
  };

  if (isLoading || !user) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[var(--nexora-surface)]">
        <p className="text-sm text-gray-500">Loading...</p>
      </main>
    );
  }

  return (
    <PageTransition>
      <main className="min-h-screen bg-[var(--nexora-surface)] pb-16">
        <div className="mx-auto w-full max-w-5xl px-3 pt-3 sm:px-4 sm:pt-6">
          <div className="mb-3">
            <BackButton />
          </div>

          {/* ─── HERO ─── */}
          <LandlordHero
            email={user.email}
            totalListings={totalListings}
            totalAvailableBeds={totalAvailableBeds}
            pendingRequests={pendingRequests}
            totalBookings={totalBookings}
          />

          {listings.some((p) => p.verificationStatus !== "approved") && (
            <div className="mt-3 flex items-center justify-between rounded-xl border border-blue-200 bg-blue-50 px-3 py-2 text-xs text-blue-700 sm:text-sm">
              <span>🔍 <strong>Get verified</strong> — 3× more views</span>
              <Link
                href="/dashboard/profile"
                className="shrink-0 font-semibold text-blue-800 hover:underline"
              >
                Apply →
              </Link>
            </div>
          )}

          {error && (
            <div className="mt-4 rounded-xl bg-red-50 p-3 text-center text-sm text-red-600">
              {error}
            </div>
          )}

          {/* ─── TABS ─── */}
          <div className="mt-4 flex gap-1 overflow-x-auto rounded-xl bg-white p-1 shadow-sm [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <button
              onClick={() => setActiveTab("listings")}
              className={`flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors sm:px-4 sm:py-2 sm:text-sm ${
                activeTab === "listings"
                  ? "bg-[var(--nexora-primary)] text-white"
                  : "text-gray-600 hover:bg-gray-100"
              }`}
            >
              <LayoutGrid size={14} />
              Listings ({stats.listings})
            </button>
            <button
              onClick={() => setActiveTab("bookings")}
              className={`flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors sm:px-4 sm:py-2 sm:text-sm ${
                activeTab === "bookings"
                  ? "bg-[var(--nexora-primary)] text-white"
                  : "text-gray-600 hover:bg-gray-100"
              }`}
            >
              <Calendar size={14} />
              Bookings ({stats.bookings})
            </button>
            <button
              onClick={() => setActiveTab("requests")}
              className={`flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors sm:px-4 sm:py-2 sm:text-sm ${
                activeTab === "requests"
                  ? "bg-[var(--nexora-primary)] text-white"
                  : "text-gray-600 hover:bg-gray-100"
              }`}
            >
              <Clock size={14} />
              Requests ({stats.requests})
            </button>
          </div>

          {/* ─── SEARCH ─── */}
          <div className="mt-3">
            <div className="relative">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder={`Search ${activeTab}...`}
                className="w-full rounded-xl border border-gray-200 bg-white py-2 pl-9 pr-3 text-sm outline-none focus:border-[var(--nexora-primary)] focus:ring-1 focus:ring-[var(--nexora-primary)]"
              />
            </div>
          </div>

          {/* ─── CONTENT ─── */}
          <div className="mt-4">
            {isFetching ? (
              <div className="grid gap-3 sm:grid-cols-2">
                {Array.from({ length: 4 }).map((_, i) => (
                  <div key={i} className="animate-pulse rounded-xl bg-white p-4 shadow-sm">
                    <div className="mb-2 h-28 w-full rounded bg-gray-200" />
                    <div className="h-4 w-2/3 rounded bg-gray-200" />
                    <div className="mt-1 h-3 w-1/2 rounded bg-gray-200" />
                  </div>
                ))}
              </div>
            ) : (
              <>
                {/* ============ LISTINGS TAB ============ */}
                {activeTab === "listings" && (
                  <>
                    {paginatedListings.length === 0 ? (
                      <div className="rounded-xl bg-white p-8 text-center shadow-sm">
                        <Home size={28} className="mx-auto text-gray-300" />
                        <p className="mt-2 text-xs text-gray-500 sm:text-sm">
                          {searchTerm
                            ? "No listings match your search."
                            : "You haven't listed any boarding houses yet."}
                        </p>
                        {!searchTerm && (
                          <Link
                            href="/dashboard/landlord/add-listing"
                            className="mt-3 inline-block rounded-full bg-[var(--nexora-primary)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--nexora-primary-hover)] sm:text-sm"
                          >
                            Add Your First Listing
                          </Link>
                        )}
                      </div>
                    ) : (
                      <>
                        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                          {paginatedListings.map((listing) => {
                            const boosted = isBoosted(listing);
                            const daysLeft = boosted ? getBoostDaysRemaining(listing) : 0;
                            const isExpanded = expandedProperties[listing.id] || false;
                            const totalBeds = (listing.bedSpaces || []).length;
                            const availableBeds = (listing.bedSpaces || []).filter((b) => b.isAvailable).length;
                            const isActive = listing.isActive !== false;
                            const isVerified = listing.verificationStatus === "approved";
                            const isPending = listing.verificationStatus === "pending";
                            const isRejected = listing.verificationStatus === "rejected";

                            const propertyBookings = bookings.filter((b) => b.propertyId === listing.id);
                            const totalRequests = propertyBookings.length;
                            const confirmedBookings = propertyBookings.filter((b) => b.status === "confirmed").length;

                            const detailHref = `/dashboard/landlord/listing/${listing.id}`;
                            const ratingsEnabled = listing.ratingsEnabled !== false;
                            const isBusy = busyId === listing.id;

                            return (
                              <div
                                key={listing.id}
                                className={`group relative overflow-hidden rounded-xl bg-white shadow-sm transition-shadow hover:shadow-md ${
                                  !isActive ? "opacity-60" : ""
                                }`}
                              >
                                {boosted && (
                                  <div className="absolute right-2 top-2 z-10 flex items-center gap-1 rounded-full bg-yellow-400 px-2 py-0.5 text-[10px] font-bold text-black shadow-sm">
                                    <Star size={11} fill="currentColor" />
                                    {daysLeft > 0 && <span>{daysLeft}d</span>}
                                  </div>
                                )}

                                <div className="absolute left-2 top-2 z-10 flex items-center gap-1 text-[10px] font-medium shadow-sm">
                                  {isVerified ? (
                                    <span className="rounded-full bg-green-100 px-2 py-0.5 text-green-700">✅ Verified</span>
                                  ) : isPending ? (
                                    <span className="rounded-full bg-yellow-100 px-2 py-0.5 text-yellow-700">⏳ Pending</span>
                                  ) : isRejected ? (
                                    <span className="rounded-full bg-red-100 px-2 py-0.5 text-red-700">❌ Rejected</span>
                                  ) : null}
                                </div>

                                <Link
                                  href={detailHref}
                                  className="block cursor-pointer transition-colors hover:bg-gray-50/40"
                                  aria-label={`View ${listing.title} details`}
                                >
                                  {listing.imageUrl && (
                                    <div className="h-32 overflow-hidden sm:h-36">
                                      <img
                                        src={listing.imageUrl}
                                        alt={listing.title}
                                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                                      />
                                    </div>
                                  )}
                                  <div className="p-3 pb-2">
                                    <div className="flex items-start gap-2">
                                      <h3 className="min-w-0 flex-1 truncate text-sm font-semibold text-gray-900">
                                        {listing.title}
                                      </h3>
                                      <ChevronRight
                                        size={14}
                                        className="mt-0.5 shrink-0 text-gray-300 transition-transform group-hover:translate-x-0.5"
                                        aria-hidden="true"
                                      />
                                    </div>
                                    <div className="mt-1 flex items-center gap-1 text-[11px] text-gray-500">
                                      <MapPin size={10} />
                                      <span className="truncate">{listing.location}</span>
                                    </div>
                                    <div className="mt-2 flex items-center justify-between text-xs">
                                      <span className="font-bold text-gray-900">
                                        K{listing.price.toLocaleString()}
                                      </span>
                                      <span className="text-[10px] text-gray-500">
                                        {totalBeds} beds ({availableBeds})
                                      </span>
                                    </div>

                                    <div className="mt-2 flex flex-wrap items-center gap-2.5 text-[10px] text-gray-400">
                                      <span className="flex items-center gap-0.5">
                                        <EyeIcon size={10} />
                                        {listing.views || 0}
                                      </span>
                                      <span className="flex items-center gap-0.5">
                                        <Users size={10} />
                                        {totalRequests}
                                      </span>
                                      <span className="flex items-center gap-0.5">
                                        <Check size={10} />
                                        {confirmedBookings}
                                      </span>
                                    </div>
                                  </div>
                                </Link>

                                {/* Action bar */}
                                <div className="px-2.5 pb-2.5">
                                  <div className="flex gap-1 overflow-x-auto border-t border-gray-100 pt-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                                    <Link
                                      href={`/dashboard/landlord/edit-listing/${listing.id}`}
                                      className="inline-flex shrink-0 items-center gap-1 rounded-full border border-gray-200 bg-white px-2.5 py-1 text-[10px] font-medium text-gray-700 transition-colors hover:bg-gray-50"
                                    >
                                      <Pencil size={10} />
                                      Edit
                                    </Link>
                                    <button
                                      onClick={() => handleToggleActive(listing)}
                                      disabled={isBusy}
                                      className="inline-flex shrink-0 items-center gap-1 rounded-full border border-gray-200 bg-white px-2.5 py-1 text-[10px] font-medium text-gray-700 transition-colors hover:bg-gray-50 disabled:opacity-50"
                                    >
                                      {isActive ? <EyeOff size={10} /> : <EyeIcon size={10} />}
                                      {isActive ? "Hide" : "Show"}
                                    </button>
                                    <Link
                                      href={`/property/${listing.id}`}
                                      target="_blank"
                                      className="inline-flex shrink-0 items-center gap-1 rounded-full border border-gray-200 bg-white px-2.5 py-1 text-[10px] font-medium text-gray-700 transition-colors hover:bg-gray-50"
                                    >
                                      <Eye size={10} />
                                      View
                                    </Link>
                                    <button
                                      onClick={() => togglePropertyExpand(listing.id)}
                                      className="inline-flex shrink-0 items-center gap-1 rounded-full border border-gray-200 bg-white px-2.5 py-1 text-[10px] font-medium text-gray-700 transition-colors hover:bg-gray-50"
                                    >
                                      <Bed size={10} />
                                      Beds
                                    </button>
                                    {/* ⭐ Ratings toggle */}
                                    <button
                                      onClick={() => handleToggleRatings(listing)}
                                      disabled={isBusy}
                                      className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-1 text-[10px] font-medium transition-colors disabled:opacity-50 ${
                                        ratingsEnabled
                                          ? "border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100"
                                          : "border-gray-200 bg-white text-gray-500 hover:bg-gray-50"
                                      }`}
                                      title={ratingsEnabled ? "Reviews enabled — tap to hide" : "Reviews hidden — tap to enable"}
                                    >
                                      <StarIcon
                                        size={10}
                                        className={ratingsEnabled ? "fill-amber-500 text-amber-500" : ""}
                                      />
                                      {ratingsEnabled ? "Reviews on" : "Reviews off"}
                                    </button>
                                    {!boosted ? (
                                      <button
                                        onClick={() => openBoostModal(listing)}
                                        className="inline-flex shrink-0 items-center gap-1 rounded-full border border-blue-200 bg-blue-50 px-2.5 py-1 text-[10px] font-semibold text-blue-700 transition-colors hover:bg-blue-100"
                                      >
                                        <Star size={10} />
                                        Boost
                                      </button>
                                    ) : (
                                      <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-yellow-50 px-2.5 py-1 text-[10px] font-semibold text-yellow-700">
                                        <Star size={10} fill="currentColor" className="text-yellow-500" />
                                        Boosted
                                      </span>
                                    )}
                                    <button
                                      onClick={() => handleDelete(listing.id)}
                                      disabled={isBusy}
                                      className="inline-flex shrink-0 items-center gap-1 rounded-full border border-red-100 bg-red-50 px-2.5 py-1 text-[10px] font-medium text-red-600 transition-colors hover:bg-red-100 disabled:opacity-50"
                                    >
                                      <Trash2 size={10} />
                                      Delete
                                    </button>
                                  </div>

                                  {isExpanded && (
                                    <div className="mt-2 border-t border-gray-100 pt-2">
                                      <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-gray-500">
                                        Manage Bed Spaces
                                      </p>
                                      {listing.rooms && listing.rooms.length > 0 ? (
                                        <div className="space-y-1.5">
                                          {listing.rooms.map((room, roomIndex) => (
                                            <div key={room.id} className="rounded-lg bg-gray-50 p-2">
                                              <p className="mb-1 text-[10px] font-semibold text-gray-600">
                                                {room.name}
                                              </p>
                                              <div className="space-y-1">
                                                {room.bedSpaces.map((bed) => (
                                                  <div
                                                    key={bed.id}
                                                    className="flex items-center justify-between rounded bg-white px-2 py-1 shadow-sm"
                                                  >
                                                    <span className="text-[10px] text-gray-700">
                                                      {bed.type || "Standard"}{" "}
                                                      {bed.isAvailable ? "🟢" : "🔴"}
                                                    </span>
                                                    <button
                                                      onClick={() =>
                                                        handleToggleOccupancy(listing.id, bed.id, roomIndex)
                                                      }
                                                      disabled={isTogglingOccupancy === bed.id}
                                                      className={`rounded px-2 py-0.5 text-[10px] font-medium text-white transition-colors disabled:opacity-50 ${
                                                        bed.isAvailable
                                                          ? "bg-green-600 hover:bg-green-700"
                                                          : "bg-red-600 hover:bg-red-700"
                                                      }`}
                                                    >
                                                      {isTogglingOccupancy === bed.id
                                                        ? "..."
                                                        : bed.isAvailable
                                                        ? "Occupy"
                                                        : "Free"}
                                                    </button>
                                                  </div>
                                                ))}
                                              </div>
                                            </div>
                                          ))}
                                        </div>
                                      ) : (
                                        <div className="space-y-1">
                                          {(listing.bedSpaces || []).map((bed) => (
                                            <div
                                              key={bed.id}
                                              className="flex items-center justify-between rounded bg-gray-50 px-2 py-1"
                                            >
                                              <span className="text-[10px] text-gray-700">
                                                {bed.type || "Standard"}{" "}
                                                {bed.isAvailable ? "🟢" : "🔴"}
                                              </span>
                                              <button
                                                onClick={() =>
                                                  handleToggleOccupancy(listing.id, bed.id)
                                                }
                                                disabled={isTogglingOccupancy === bed.id}
                                                className={`rounded px-2 py-0.5 text-[10px] font-medium text-white transition-colors disabled:opacity-50 ${
                                                  bed.isAvailable
                                                    ? "bg-green-600 hover:bg-green-700"
                                                    : "bg-red-600 hover:bg-red-700"
                                                }`}
                                              >
                                                {isTogglingOccupancy === bed.id
                                                  ? "..."
                                                  : bed.isAvailable
                                                  ? "Occupy"
                                                  : "Free"}
                                              </button>
                                            </div>
                                          ))}
                                        </div>
                                      )}
                                    </div>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                        {hasMoreListings && (
                          <div className="mt-4 text-center">
                            <button
                              onClick={() => setVisibleListings((prev) => prev + PAGE_SIZE)}
                              className="rounded-full bg-white px-5 py-1.5 text-xs font-medium text-[var(--nexora-primary)] shadow-sm hover:bg-gray-50 sm:text-sm"
                            >
                              Load More
                            </button>
                          </div>
                        )}
                      </>
                    )}
                  </>
                )}

                {/* ============ BOOKINGS TAB ============ */}
                {activeTab === "bookings" && (
                  <>
                    <div className="mb-3 flex flex-wrap gap-1.5">
                      {(
                        ["all", "requested", "approved", "confirmed", "rejected"] as BookingStatusFilter[]
                      ).map((status) => (
                        <button
                          key={status}
                          onClick={() => setBookingStatusFilter(status)}
                          className={`rounded-full px-2.5 py-1 text-[10px] font-semibold transition-colors sm:px-3 sm:text-xs ${
                            bookingStatusFilter === status
                              ? "bg-[var(--nexora-primary)] text-white"
                              : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                          }`}
                        >
                          {status.charAt(0).toUpperCase() + status.slice(1)}
                        </button>
                      ))}
                    </div>

                    {paginatedBookings.length === 0 ? (
                      <div className="rounded-xl bg-white p-8 text-center shadow-sm">
                        <Calendar size={28} className="mx-auto text-gray-300" />
                        <p className="mt-2 text-xs text-gray-500 sm:text-sm">
                          {searchTerm ? "No bookings match your search." : "No bookings yet."}
                        </p>
                      </div>
                    ) : (
                      <>
                        <div className="space-y-2">
                          {paginatedBookings.map((booking) => {
                            const statusColor =
                              booking.status === "confirmed"
                                ? "bg-green-100 text-green-700"
                                : booking.status === "approved"
                                ? "bg-blue-100 text-blue-700"
                                : booking.status === "rejected"
                                ? "bg-red-100 text-red-700"
                                : "bg-amber-100 text-amber-700";
                            return (
                              <div
                                key={booking.id}
                                className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white p-3 shadow-sm transition-shadow hover:shadow-md"
                              >
                                <div className="min-w-0 flex-1">
                                  <p className="truncate text-sm font-medium text-gray-900">
                                    {booking.propertyTitle}
                                  </p>
                                  <p className="text-[11px] text-gray-500">
                                    {booking.studentName} • K{booking.price.toLocaleString()} /
                                    {booking.paymentPeriod === "termly" ? "term" : "mo"}
                                  </p>
                                  <div className="mt-1 flex flex-wrap items-center gap-2">
                                    <span
                                      className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${statusColor}`}
                                    >
                                      {booking.status}
                                    </span>
                                    {booking.confirmationId && (
                                      <span className="text-[10px] text-gray-400">
                                        ID: {booking.confirmationId}
                                      </span>
                                    )}
                                  </div>
                                </div>
                                <Link
                                  href={`/verify/${booking.id}`}
                                  target="_blank"
                                  className="inline-flex shrink-0 items-center gap-1 rounded-full border border-gray-200 bg-white px-2.5 py-1 text-[10px] font-medium text-gray-600 transition-colors hover:bg-blue-50 hover:text-blue-600"
                                >
                                  <Eye size={11} />
                                  Verify
                                </Link>
                              </div>
                            );
                          })}
                        </div>
                        {hasMoreBookings && (
                          <div className="mt-4 text-center">
                            <button
                              onClick={() => setVisibleBookings((prev) => prev + PAGE_SIZE)}
                              className="rounded-full bg-white px-5 py-1.5 text-xs font-medium text-[var(--nexora-primary)] shadow-sm hover:bg-gray-50 sm:text-sm"
                            >
                              Load More
                            </button>
                          </div>
                        )}
                      </>
                    )}
                  </>
                )}

                {/* ============ REQUESTS TAB ============ */}
                {activeTab === "requests" && (
                  <>
                    {paginatedRequests.length === 0 ? (
                      <div className="rounded-xl bg-white p-8 text-center shadow-sm">
                        <Clock size={28} className="mx-auto text-gray-300" />
                        <p className="mt-2 text-xs text-gray-500 sm:text-sm">
                          {searchTerm
                            ? "No requests match your search."
                            : "No pending booking requests."}
                        </p>
                      </div>
                    ) : (
                      <>
                        <div className="space-y-2">
                          {paginatedRequests.map((booking) => (
                            <div
                              key={booking.id}
                              className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white p-3 shadow-sm transition-shadow hover:shadow-md"
                            >
                              <div className="min-w-0 flex-1">
                                <p className="truncate text-sm font-medium text-gray-900">
                                  {booking.propertyTitle}
                                </p>
                                <p className="text-[11px] text-gray-500">
                                  {booking.studentName}
                                  {booking.studentPhone && (
                                    <span className="ml-2 text-gray-400">
                                      📞 {booking.studentPhone}
                                    </span>
                                  )}
                                </p>
                                <p className="text-[11px] text-gray-500">
                                  K{booking.price.toLocaleString()} /
                                  {booking.paymentPeriod === "termly" ? "term" : "mo"}
                                </p>
                              </div>
                              <div className="flex shrink-0 items-center gap-1.5">
                                <button
                                  onClick={() => handleReject(booking)}
                                  className="inline-flex items-center gap-1 rounded-full border border-red-200 bg-white px-2.5 py-1 text-[10px] font-semibold text-red-600 transition-colors hover:bg-red-50"
                                >
                                  <X size={11} />
                                  Reject
                                </button>
                                <button
                                  onClick={() => handleApprove(booking)}
                                  className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-semibold text-white transition-colors"
                                  style={{ backgroundColor: "var(--nexora-success)" }}
                                >
                                  <Check size={11} />
                                  Approve
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                        {hasMoreRequests && (
                          <div className="mt-4 text-center">
                            <button
                              onClick={() => setVisibleRequests((prev) => prev + PAGE_SIZE)}
                              className="rounded-full bg-white px-5 py-1.5 text-xs font-medium text-[var(--nexora-primary)] shadow-sm hover:bg-gray-50 sm:text-sm"
                            >
                              Load More
                            </button>
                          </div>
                        )}
                      </>
                    )}
                  </>
                )}
              </>
            )}
          </div>
        </div>

        {/* Boost Modal */}
        {boostModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4">
            <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-xl sm:p-6">
              <div className="mb-4 flex items-center justify-between">
                <h3 className="text-base font-bold text-[var(--nexora-text-primary)] sm:text-lg">
                  Boost Listing
                </h3>
                <button
                  onClick={closeBoostModal}
                  className="rounded-full p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-600"
                  aria-label="Close"
                >
                  <X size={20} />
                </button>
              </div>
              <div className="space-y-3">
                <p className="text-sm text-gray-600">
                  You are about to boost <strong>{boostPropertyTitle}</strong>.
                </p>
                <div className="rounded-lg bg-blue-50 p-3 text-sm text-blue-800">
                  <p className="font-semibold text-xs">Payment Instructions</p>
                  <p className="mt-1 text-xs">
                    Pay <strong>K100</strong> via Mobile Money to:
                  </p>
                  <p className="mt-1 font-mono text-sm">+260 771 319 817</p>
                  <p className="mt-1 text-[10px] text-blue-600">
                    Reference: Boost {boostPropertyId?.slice(0, 8)}
                  </p>
                </div>
                <p className="text-[11px] text-gray-500">
                  After payment, contact support or wait for admin to activate
                  your boost. It will be active for 30 days.
                </p>
                <button
                  onClick={() => {
                    toast.info("Boost request sent. Admin will review and activate.");
                    closeBoostModal();
                  }}
                  className="w-full rounded-full bg-[var(--nexora-primary)] py-2.5 text-sm font-semibold text-white hover:bg-[var(--nexora-primary-hover)]"
                >
                  I Have Paid (Request Activation)
                </button>
                <button
                  onClick={closeBoostModal}
                  className="w-full rounded-full bg-gray-100 py-2.5 text-sm font-medium text-gray-600 hover:bg-gray-200"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        )}
      </main>

      <LandlordOnboardingModal landlordName={user.email?.split("@")[0] || "Landlord"} />
    </PageTransition>
  );
}