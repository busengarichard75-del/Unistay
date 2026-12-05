"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Plus, Trash2, Check, X, Pencil, Eye, Search, LayoutGrid, Calendar, Clock, Home, MapPin, Star, Info, XCircle, ChevronDown, ChevronRight, Bed, EyeOff, Eye as EyeIcon, BarChart3, Users, CalendarCheck, BedDouble } from "lucide-react";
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

  // UI State
  const [activeTab, setActiveTab] = useState<"listings" | "bookings" | "requests">("listings");
  const [searchTerm, setSearchTerm] = useState("");
  const [visibleListings, setVisibleListings] = useState(PAGE_SIZE);
  const [visibleBookings, setVisibleBookings] = useState(PAGE_SIZE);
  const [visibleRequests, setVisibleRequests] = useState(PAGE_SIZE);
  
  const [bookingStatusFilter, setBookingStatusFilter] = useState<BookingStatusFilter>("all");

  const [boostModalOpen, setBoostModalOpen] = useState(false);
  const [boostPropertyId, setBoostPropertyId] = useState<string | null>(null);
  const [boostPropertyTitle, setBoostPropertyTitle] = useState("");
  const [isSubmittingBoost, setIsSubmittingBoost] = useState(false);

  const [expandedProperties, setExpandedProperties] = useState<Record<string, boolean>>({});
  const [isTogglingOccupancy, setIsTogglingOccupancy] = useState<string | null>(null);

  const totalListings = listings.length;
  const totalAvailableBeds = listings.reduce((acc, p) => {
    const beds = p.bedSpaces || [];
    return acc + beds.filter(b => b.isAvailable).length;
  }, 0);
  const pendingRequests = bookings.filter(b => b.status === "requested").length;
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
    try {
      await deleteProperty(id);
      setListings((prev) => prev.filter((l) => l.id !== id));
      toast.success("Listing deleted successfully.");
    } catch {
      toast.error("Failed to delete listing. Please try again.");
    }
  }

  async function handleToggleActive(property: Property) {
    try {
      const newActive = !property.isActive;
      await updateProperty(property.id, { isActive: newActive });
      setListings((prev) =>
        prev.map((p) =>
          p.id === property.id ? { ...p, isActive: newActive } : p
        )
      );
      toast.success(newActive ? "Listing activated." : "Listing deactivated.");
    } catch {
      toast.error("Failed to update listing status.");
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
        body: JSON.stringify({
          bookingId: booking.id,
          type: "booking_approved",
        }),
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
        body: JSON.stringify({
          bookingId: booking.id,
          type: "booking_rejected",
        }),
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
    setIsSubmittingBoost(false);
  };

  const togglePropertyExpand = (propertyId: string) => {
    setExpandedProperties((prev) => ({
      ...prev,
      [propertyId]: !prev[propertyId],
    }));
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
            const updatedBedSpaces = room.bedSpaces.map((bed) => {
              if (bed.id === bedSpaceId) {
                return { ...bed, isAvailable: !bed.isAvailable };
              }
              return bed;
            });
            return { ...room, bedSpaces: updatedBedSpaces };
          }
          return room;
        });
        updatedProperty.rooms = updatedRooms;
        updatedProperty.bedSpaces = updatedRooms.flatMap((r) => r.bedSpaces);
      } else {
        const updatedBedSpaces = (property.bedSpaces || []).map((bed) => {
          if (bed.id === bedSpaceId) {
            return { ...bed, isAvailable: !bed.isAvailable };
          }
          return bed;
        });
        updatedProperty.bedSpaces = updatedBedSpaces;
      }

      await updateProperty(propertyId, {
        bedSpaces: updatedProperty.bedSpaces,
        rooms: updatedProperty.rooms,
      });

      setListings((prev) =>
        prev.map((p) =>
          p.id === propertyId ? updatedProperty : p
        )
      );

      toast.success("Bed space updated successfully!");
    } catch {
      toast.error("Failed to update occupancy.");
    } finally {
      setIsTogglingOccupancy(null);
    }
  };

  const requestedBookings = bookings.filter((b) => b.status === "requested");

  const filterBySearch = <T extends Property | Booking>(items: T[], term: string, searchKeys: (keyof T)[]): T[] => {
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
      <main className="min-h-screen bg-[var(--nexora-surface)] py-6">
        <div className="container-medium">
          <div className="mb-4">
            <BackButton />
          </div>

          {/* ─── LANDLORD HERO ─── */}
          <LandlordHero
            email={user.email}
            totalListings={totalListings}
            totalAvailableBeds={totalAvailableBeds}
            pendingRequests={pendingRequests}
            totalBookings={totalBookings}
          />

          {listings.some((p) => p.verificationStatus !== "approved") && (
            <div className="mt-4 rounded-xl bg-blue-50 border border-blue-200 p-3 text-sm text-blue-700 flex items-center justify-between">
              <span>🔍 <strong>Get verified</strong> – Verified properties get 3x more views.</span>
              <Link href="/dashboard/profile" className="font-semibold text-blue-800 hover:underline">
                Apply Now →
              </Link>
            </div>
          )}

          {error && (
            <div className="mt-6 rounded-2xl bg-red-50 p-4 text-center text-sm text-red-600">
              {error}
            </div>
          )}

          {/* ─── TABS ─── */}
          <div className="mt-6 flex flex-wrap gap-2 rounded-2xl bg-white p-1 shadow-sm">
            <button
              onClick={() => setActiveTab("listings")}
              className={`flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium transition-colors ${
                activeTab === "listings" ? "bg-[var(--nexora-primary)] text-white" : "text-gray-600 hover:bg-gray-100"
              }`}
            >
              <LayoutGrid size={16} />
              Listings ({stats.listings})
            </button>
            <button
              onClick={() => setActiveTab("bookings")}
              className={`flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium transition-colors ${
                activeTab === "bookings" ? "bg-[var(--nexora-primary)] text-white" : "text-gray-600 hover:bg-gray-100"
              }`}
            >
              <Calendar size={16} />
              Bookings ({stats.bookings})
            </button>
            <button
              onClick={() => setActiveTab("requests")}
              className={`flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium transition-colors ${
                activeTab === "requests" ? "bg-[var(--nexora-primary)] text-white" : "text-gray-600 hover:bg-gray-100"
              }`}
            >
              <Clock size={16} />
              Requests ({stats.requests})
            </button>
          </div>

          {/* ─── SEARCH ─── */}
          <div className="mt-4">
            <div className="relative">
              <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder={`Search ${activeTab}...`}
                className="w-full rounded-xl border border-gray-200 bg-white py-2.5 pl-10 pr-4 text-sm outline-none focus:border-[var(--nexora-primary)] focus:ring-1 focus:ring-[var(--nexora-primary)]"
              />
            </div>
          </div>

          {/* ─── CONTENT ─── */}
          <div className="mt-6">
            {isFetching ? (
              <div className="grid gap-4 sm:grid-cols-2">
                {Array.from({ length: 4 }).map((_, i) => (
                  <div key={i} className="animate-pulse rounded-xl bg-white p-4 shadow-sm">
                    <div className="mb-2 h-32 w-full rounded bg-gray-200" />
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
                      <div className="rounded-2xl bg-white p-8 text-center shadow-sm">
                        <Home size={32} className="mx-auto text-gray-300" />
                        <p className="mt-2 text-sm text-gray-500">
                          {searchTerm ? "No listings match your search." : "You haven't listed any boarding houses yet."}
                        </p>
                        {!searchTerm && (
                          <Link
                            href="/dashboard/landlord/add-listing"
                            className="mt-3 inline-block rounded-full bg-[var(--nexora-primary)] px-4 py-2 text-sm font-medium text-white hover:bg-[var(--nexora-primary-hover)]"
                          >
                            Add Your First Listing
                          </Link>
                        )}
                      </div>
                    ) : (
                      <>
                        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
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

                            return (
                              <div
                                key={listing.id}
                                className={`group rounded-xl bg-white shadow-sm transition-shadow hover:shadow-md overflow-hidden relative ${
                                  !isActive ? "opacity-60" : ""
                                }`}
                              >
                                {boosted && (
                                  <div className="absolute top-3 right-3 z-10 flex items-center gap-1 rounded-full bg-yellow-400 px-2.5 py-1 text-xs font-bold text-black shadow-sm">
                                    <Star size={14} fill="currentColor" />
                                    Boosted
                                    {daysLeft > 0 && <span className="ml-1 text-[10px]">{daysLeft}d</span>}
                                  </div>
                                )}

                                <div className="absolute top-3 left-3 z-10 flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium shadow-sm">
                                  {isVerified ? (
                                    <span className="bg-green-100 text-green-700 px-2.5 py-0.5 rounded-full">✅ Verified</span>
                                  ) : isPending ? (
                                    <span className="bg-yellow-100 text-yellow-700 px-2.5 py-0.5 rounded-full">⏳ Pending</span>
                                  ) : isRejected ? (
                                    <span className="bg-red-100 text-red-700 px-2.5 py-0.5 rounded-full">❌ Rejected</span>
                                  ) : null}
                                </div>

                                {/* ── Clickable top section → detail page ── */}
                                <Link
                                  href={detailHref}
                                  className="block cursor-pointer transition-colors hover:bg-gray-50/40"
                                  aria-label={`View ${listing.title} details`}
                                >
                                  {listing.imageUrl && (
                                    <div className="h-40 overflow-hidden">
                                      <img src={listing.imageUrl} alt={listing.title} className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105" />
                                    </div>
                                  )}
                                  <div className="p-4 pb-2">
                                    <div className="flex items-start gap-2">
                                      <h3 className="min-w-0 flex-1 font-semibold text-gray-900 truncate">{listing.title}</h3>
                                      <ChevronRight
                                        size={16}
                                        className="mt-0.5 shrink-0 text-gray-300 transition-transform group-hover:translate-x-0.5 group-hover:text-gray-500"
                                        aria-hidden="true"
                                      />
                                    </div>
                                    <div className="mt-1 flex items-center gap-1 text-xs text-gray-500">
                                      <MapPin size={12} />
                                      {listing.location}
                                    </div>
                                    <div className="mt-2 flex items-center justify-between text-sm">
                                      <span className="font-bold text-gray-900">K{listing.price.toLocaleString()}</span>
                                      <span className="text-xs text-gray-500">{totalBeds} beds ({availableBeds} available)</span>
                                    </div>

                                    <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-gray-400">
                                      <span className="flex items-center gap-1">
                                        <EyeIcon size={12} />
                                        {listing.views || 0}
                                      </span>
                                      <span className="flex items-center gap-1">
                                        <Users size={12} />
                                        {totalRequests}
                                      </span>
                                      <span className="flex items-center gap-1">
                                        <Check size={12} />
                                        {confirmedBookings}
                                      </span>
                                    </div>
                                  </div>
                                </Link>

                                {/* ── Action buttons (outside the link) ── */}
                                <div className="px-4 pb-4">
                                  <div className="flex flex-wrap items-center gap-1 border-t border-gray-100 pt-3">
                                    <Link
                                      href={`/dashboard/landlord/edit-listing/${listing.id}`}
                                      className="rounded-full p-2 text-gray-400 transition-colors hover:bg-blue-50 hover:text-blue-600"
                                      aria-label="Edit listing"
                                    >
                                      <Pencil size={16} />
                                    </Link>
                                    <button
                                      onClick={() => handleDelete(listing.id)}
                                      className="rounded-full p-2 text-gray-400 transition-colors hover:bg-red-50 hover:text-red-600"
                                      aria-label="Delete listing"
                                    >
                                      <Trash2 size={16} />
                                    </button>
                                    <button
                                      onClick={() => handleToggleActive(listing)}
                                      className="rounded-full p-2 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-600"
                                      aria-label={isActive ? "Deactivate" : "Activate"}
                                    >
                                      {isActive ? <EyeOff size={16} /> : <EyeIcon size={16} />}
                                    </button>
                                    <Link
                                      href={`/property/${listing.id}`}
                                      target="_blank"
                                      className="rounded-full p-2 text-gray-400 transition-colors hover:bg-blue-50 hover:text-blue-600"
                                      aria-label="View public listing"
                                    >
                                      <Eye size={16} />
                                    </Link>
                                    <button
                                      onClick={() => togglePropertyExpand(listing.id)}
                                      className="rounded-full p-2 text-gray-400 transition-colors hover:bg-blue-50 hover:text-blue-600"
                                      aria-label="Manage beds"
                                    >
                                      <Bed size={16} />
                                    </button>
                                    <div className="flex-1"></div>
                                    {!boosted ? (
                                      <button
                                        onClick={() => openBoostModal(listing)}
                                        className="rounded-full bg-blue-50 px-3 py-1.5 text-xs font-medium text-blue-600 transition-colors hover:bg-blue-100"
                                      >
                                        <Star size={14} className="inline mr-1" />
                                        Boost (K100)
                                      </button>
                                    ) : (
                                      <span className="text-xs text-green-600 flex items-center gap-1">
                                        <Star size={14} fill="currentColor" className="text-yellow-400" />
                                        Boosted
                                      </span>
                                    )}
                                  </div>

                                  {isExpanded && (
                                    <div className="mt-3 border-t border-gray-100 pt-3">
                                      <p className="text-xs font-medium text-gray-700 mb-2">Manage Bed Spaces</p>
                                      {listing.rooms && listing.rooms.length > 0 ? (
                                        <div className="space-y-2">
                                          {listing.rooms.map((room, roomIndex) => (
                                            <div key={room.id} className="bg-gray-50 rounded-lg p-2">
                                              <p className="text-xs font-medium text-gray-600 mb-1">{room.name}</p>
                                              <div className="space-y-1">
                                                {room.bedSpaces.map((bed) => (
                                                  <div key={bed.id} className="flex items-center justify-between bg-white rounded px-2 py-1 shadow-sm">
                                                    <span className="text-xs text-gray-700">
                                                      {bed.type || "Standard"} {bed.isAvailable ? "🟢 Available" : "🔴 Occupied"}
                                                    </span>
                                                    <button
                                                      onClick={() => handleToggleOccupancy(listing.id, bed.id, roomIndex)}
                                                      disabled={isTogglingOccupancy === bed.id}
                                                      className={`text-xs px-2 py-0.5 rounded transition-colors ${
                                                        bed.isAvailable
                                                          ? "bg-green-600 hover:bg-green-700 text-white"
                                                          : "bg-red-600 hover:bg-red-700 text-white"
                                                      } disabled:opacity-50`}
                                                    >
                                                      {isTogglingOccupancy === bed.id ? "..." : bed.isAvailable ? "Mark Occupied" : "Mark Available"}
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
                                            <div key={bed.id} className="flex items-center justify-between bg-gray-50 rounded px-2 py-1">
                                              <span className="text-xs text-gray-700">
                                                {bed.type || "Standard"} {bed.isAvailable ? "🟢 Available" : "🔴 Occupied"}
                                              </span>
                                              <button
                                                onClick={() => handleToggleOccupancy(listing.id, bed.id)}
                                                disabled={isTogglingOccupancy === bed.id}
                                                className={`text-xs px-2 py-0.5 rounded transition-colors ${
                                                  bed.isAvailable
                                                    ? "bg-green-600 hover:bg-green-700 text-white"
                                                    : "bg-red-600 hover:bg-red-700 text-white"
                                                } disabled:opacity-50`}
                                              >
                                                {isTogglingOccupancy === bed.id ? "..." : bed.isAvailable ? "Mark Occupied" : "Mark Available"}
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
                          <div className="mt-6 text-center">
                            <button
                              onClick={() => setVisibleListings((prev) => prev + PAGE_SIZE)}
                              className="rounded-full bg-white px-6 py-2 text-sm font-medium text-[var(--nexora-primary)] shadow-sm hover:bg-gray-50"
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
                    <div className="mb-4 flex flex-wrap gap-2">
                      {(["all", "requested", "approved", "confirmed", "rejected"] as BookingStatusFilter[]).map((status) => (
                        <button
                          key={status}
                          onClick={() => setBookingStatusFilter(status)}
                          className={`rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${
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
                      <div className="rounded-2xl bg-white p-8 text-center shadow-sm">
                        <Calendar size={32} className="mx-auto text-gray-300" />
                        <p className="mt-2 text-sm text-gray-500">
                          {searchTerm ? "No bookings match your search." : "No bookings yet."}
                        </p>
                      </div>
                    ) : (
                      <>
                        <div className="space-y-3">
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
                                className="flex flex-wrap items-center justify-between rounded-xl bg-white p-4 shadow-sm transition-shadow hover:shadow-md"
                              >
                                <div className="min-w-0 flex-1">
                                  <p className="text-sm font-medium text-gray-900">{booking.propertyTitle}</p>
                                  <p className="text-xs text-gray-500">
                                    {booking.studentName} • K{booking.price.toLocaleString()} /{booking.paymentPeriod === "termly" ? "term" : "month"}
                                  </p>
                                  <span className={`mt-1 inline-block rounded-full px-2 py-0.5 text-xs font-medium ${statusColor}`}>
                                    {booking.status}
                                  </span>
                                  {booking.confirmationId && (
                                    <span className="ml-2 text-xs text-gray-400">ID: {booking.confirmationId}</span>
                                  )}
                                </div>
                                <div className="mt-2 flex shrink-0 items-center gap-2 sm:mt-0">
                                  <Link
                                    href={`/verify/${booking.id}`}
                                    target="_blank"
                                    className="flex items-center gap-1 rounded-full bg-gray-100 px-3 py-1.5 text-xs font-medium text-gray-600 transition-colors hover:bg-blue-50 hover:text-blue-600"
                                  >
                                    <Eye size={14} />
                                    Verify
                                  </Link>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                        {hasMoreBookings && (
                          <div className="mt-6 text-center">
                            <button
                              onClick={() => setVisibleBookings((prev) => prev + PAGE_SIZE)}
                              className="rounded-full bg-white px-6 py-2 text-sm font-medium text-[var(--nexora-primary)] shadow-sm hover:bg-gray-50"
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
                      <div className="rounded-2xl bg-white p-8 text-center shadow-sm">
                        <Clock size={32} className="mx-auto text-gray-300" />
                        <p className="mt-2 text-sm text-gray-500">
                          {searchTerm ? "No requests match your search." : "No pending booking requests."}
                        </p>
                      </div>
                    ) : (
                      <>
                        <div className="space-y-3">
                          {paginatedRequests.map((booking) => (
                            <div
                              key={booking.id}
                              className="flex flex-wrap items-center justify-between rounded-xl bg-white p-4 shadow-sm transition-shadow hover:shadow-md"
                            >
                              <div className="min-w-0 flex-1">
                                <p className="text-sm font-medium text-gray-900">{booking.propertyTitle}</p>
                                <p className="text-xs text-gray-500">
                                  Requested by {booking.studentName}
                                  {booking.studentPhone && (
                                    <span className="ml-2 text-gray-400">📞 {booking.studentPhone}</span>
                                  )}
                                </p>
                                <p className="text-xs text-gray-500">
                                  K{booking.price.toLocaleString()} /{booking.paymentPeriod === "termly" ? "term" : "month"}
                                </p>
                              </div>
                              <div className="mt-2 flex shrink-0 items-center gap-2 sm:mt-0">
                                <button
                                  onClick={() => handleReject(booking)}
                                  className="flex items-center gap-1 rounded-full bg-gray-100 px-3 py-1.5 text-xs font-medium text-gray-600 transition-colors hover:bg-red-50 hover:text-red-600"
                                >
                                  <X size={14} />
                                  Reject
                                </button>
                                <button
                                  onClick={() => handleApprove(booking)}
                                  className="flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-medium text-white transition-colors"
                                  style={{ backgroundColor: "var(--nexora-success)" }}
                                >
                                  <Check size={14} />
                                  Approve
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                        {hasMoreRequests && (
                          <div className="mt-6 text-center">
                            <button
                              onClick={() => setVisibleRequests((prev) => prev + PAGE_SIZE)}
                              className="rounded-full bg-white px-6 py-2 text-sm font-medium text-[var(--nexora-primary)] shadow-sm hover:bg-gray-50"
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
            <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold text-[var(--nexora-text-primary)]">Boost Listing</h3>
                <button
                  onClick={closeBoostModal}
                  className="rounded-full p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-600"
                >
                  <XCircle size={24} />
                </button>
              </div>
              <div className="space-y-4">
                <p className="text-sm text-gray-600">
                  You are about to boost <strong>{boostPropertyTitle}</strong>.
                </p>
                <div className="rounded-lg bg-blue-50 p-4 text-sm text-blue-800">
                  <p className="font-medium">Payment Instructions</p>
                  <p className="mt-1">Pay <strong>K100</strong> via Mobile Money to:</p>
                  <p className="mt-1 font-mono text-base">+260 771 319 817</p>
                  <p className="mt-1 text-xs text-blue-600">Reference: Boost {boostPropertyId?.slice(0, 8)}</p>
                </div>
                <p className="text-xs text-gray-500">
                  After payment, contact support or wait for admin to activate your boost. It will be active for 30 days.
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

      {/* ─── ONBOARDING MODAL ─── */}
      <LandlordOnboardingModal landlordName={user.email?.split("@")[0] || "Landlord"} />
    </PageTransition>
  );
}