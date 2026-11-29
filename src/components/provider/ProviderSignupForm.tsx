"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import { createUserWithEmailAndPassword, updateProfile } from "firebase/auth";
import { doc, setDoc } from "firebase/firestore";
import { auth, db } from "@/lib/firebase";
import {
  User as UserIcon,
  Mail,
  Lock,
  Phone,
  School,
  Eye,
  EyeOff,
  Check,
  ShieldCheck,
  Wrench,
  ShoppingBag,
  MapPin,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import { universities } from "@/data/universities";
import { useAuth } from "@/lib/AuthContext";
import {
  SERVICE_CATEGORIES,
  PAYMENT_METHOD_LABELS,
  PaymentMethod,
} from "@/types/service";
import { PRODUCT_CATEGORIES } from "@/types/product";

// ⭐ Dynamic import for map (SSR-safe)
const LocationPicker = dynamic(
  () => import("@/components/map/LocationPicker").then((mod) => mod.LocationPicker),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[250px] w-full items-center justify-center rounded-xl border border-gray-200 bg-gray-50">
        <span className="text-xs font-medium text-gray-400">Loading map...</span>
      </div>
    ),
  }
);

type ProviderType = "service" | "product";

export function ProviderSignupForm() {
  const router = useRouter();
  const { refreshUser } = useAuth();

  const [fullName, setFullName] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [email, setEmail] = useState("");
  const [university, setUniversity] = useState("");
  const [password, setPassword] = useState("");
  const [providerType, setProviderType] = useState<ProviderType>("service");
  const [showPassword, setShowPassword] = useState(false);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  // ⭐ Business Defaults (optional — for fast uploads later)
  const [address, setAddress] = useState("");
  const [tagline, setTagline] = useState("");
  const [primaryServiceCategory, setPrimaryServiceCategory] = useState("");
  const [primaryProductCategory, setPrimaryProductCategory] = useState("");
  const [defaultPaymentMethods, setDefaultPaymentMethods] = useState<PaymentMethod[]>(["cash"]);
  const [workingHoursFrom, setWorkingHoursFrom] = useState("08:00");
  const [workingHoursTo, setWorkingHoursTo] = useState("18:00");

  // ⭐ Map pin
  const [mapLocation, setMapLocation] = useState<{ lat: number; lng: number } | null>(null);

  function togglePaymentMethod(method: PaymentMethod) {
    setDefaultPaymentMethods((prev) =>
      prev.includes(method) ? prev.filter((m) => m !== method) : [...prev, method]
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    if (!fullName.trim() || !whatsapp.trim() || !email.trim() || !password.trim()) {
      toast.error("Please fill in all required fields.");
      return;
    }
    if (!university) {
      toast.error("Please select your university or area.");
      return;
    }
    if (password.length < 6) {
      toast.error("Password must be at least 6 characters.");
      return;
    }
    if (!acceptedTerms) {
      toast.error("Please accept the Terms of Service and Privacy Policy to continue.");
      return;
    }

    setIsLoading(true);

    try {
      const cred = await createUserWithEmailAndPassword(auth, email, password);
      const fbUser = cred.user;

      await updateProfile(fbUser, { displayName: fullName });

      await setDoc(doc(db, "users", fbUser.uid), {
        fullName: fullName.trim(),
        email,
        phone: whatsapp.trim(),
        whatsapp: whatsapp.trim(),
        university,
        role: "service_provider",
        providerType,
        createdAt: Date.now(),
        hasAcceptedTerms: true,
        acceptedTermsAt: Date.now(),
        verificationStatus: "pending",
        // ⭐ Business defaults (only saved if filled)
        ...(address.trim() && { address: address.trim() }),
        ...(tagline.trim() && { tagline: tagline.trim() }),
        ...(providerType === "service" && primaryServiceCategory && { primaryServiceCategory }),
        ...(providerType === "product" && primaryProductCategory && { primaryProductCategory }),
        ...(providerType === "service" && defaultPaymentMethods.length > 0 && { defaultPaymentMethods }),
        ...(providerType === "service" && workingHoursFrom && { defaultWorkingHoursFrom: workingHoursFrom }),
        ...(providerType === "service" && workingHoursTo && { defaultWorkingHoursTo: workingHoursTo }),
        // ⭐ Map pin
        ...(mapLocation && { latitude: mapLocation.lat, longitude: mapLocation.lng }),
      });

      if (refreshUser) await refreshUser();

      toast.success("Welcome to Peza! 🎉 Your account is under review.");
      router.push("/dashboard/provider");
    } catch (error: any) {
      console.error("Provider signup error:", error);
      if (error.code === "auth/email-already-in-use") {
        toast.error("This email is already registered. Try logging in instead.");
      } else if (error.code === "auth/weak-password") {
        toast.error("Password should be at least 6 characters.");
      } else if (error.code === "auth/invalid-email") {
        toast.error("That email doesn't look right.");
      } else {
        toast.error("Something went wrong. Please try again.");
      }
    } finally {
      setIsLoading(false);
    }
  }

  const canPulse = !isLoading && acceptedTerms;

  return (
    <>
      <style>{`
        @keyframes peza-provider-glow {
          0%, 100% {
            box-shadow:
              0 8px 20px -6px rgba(99, 102, 241, 0.5),
              0 0 0 0 rgba(139, 92, 246, 0.55);
          }
          50% {
            box-shadow:
              0 8px 24px -6px rgba(99, 102, 241, 0.65),
              0 0 0 14px rgba(139, 92, 246, 0);
          }
        }
        .peza-provider-glow {
          animation: peza-provider-glow 2.6s ease-in-out infinite;
        }
        @media (prefers-reduced-motion: reduce) {
          .peza-provider-glow { animation: none; }
        }
      `}</style>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* ─── Provider type ─── */}
        <div>
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-gray-400">
            I mainly want to
          </p>
          <div className="grid grid-cols-2 gap-3">
            <TypeCard
              active={providerType === "service"}
              onClick={() => setProviderType("service")}
              icon={<Wrench size={20} />}
              title="Offer a Service"
              subtitle="Barber, printing, repairs…"
            />
            <TypeCard
              active={providerType === "product"}
              onClick={() => setProviderType("product")}
              icon={<ShoppingBag size={20} />}
              title="Sell Products"
              subtitle="Phones, books, food…"
            />
          </div>
        </div>

        {/* ─── Details ─── */}
        <div className="space-y-3">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-gray-400">
            Your details
          </p>

          <Field
            icon={<UserIcon size={16} />}
            type="text"
            value={fullName}
            onChange={setFullName}
            placeholder="Full name / Business name"
            disabled={isLoading}
          />

          <Field
            icon={<Phone size={16} />}
            type="tel"
            value={whatsapp}
            onChange={setWhatsapp}
            placeholder="WhatsApp number (e.g., 097 123 4567)"
            disabled={isLoading}
          />

          <Field
            icon={<Mail size={16} />}
            type="email"
            value={email}
            onChange={setEmail}
            placeholder="Email Address"
            disabled={isLoading}
          />
        </div>

        {/* ─── University / area ─── */}
        <div className="space-y-3">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-gray-400">
            Primary area
          </p>
          <div className="relative">
            <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400">
              <School size={16} />
            </span>
            <select
              value={university}
              onChange={(e) => setUniversity(e.target.value)}
              disabled={isLoading}
              className="w-full appearance-none rounded-xl border border-gray-200 bg-white py-3 pl-11 pr-10 text-sm text-gray-900 outline-none transition-all focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 disabled:bg-gray-50"
            >
              <option value="">Select your university or area</option>
              {universities.map((u) => (
                <option key={u.id} value={u.id} disabled={!u.isAvailable}>
                  {u.name}
                  {!u.isAvailable ? " (coming soon)" : ""}
                </option>
              ))}
            </select>
            <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-400">
              ▾
            </span>
          </div>
        </div>

        {/* ⭐ NEW: Base location map */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-gray-400">
              Pin your base location
            </p>
            {mapLocation && (
              <span className="flex items-center gap-1 text-[10px] font-bold text-emerald-600">
                <Check size={12} /> Location Set
              </span>
            )}
          </div>
          <LocationPicker onLocationSelect={(lat, lng) => setMapLocation({ lat, lng })} />
          <p className="text-[11px] text-gray-400 flex items-center gap-1">
            <MapPin size={12} /> Students will see this pin on the Peza GPS map.
          </p>
        </div>

        {/* ⭐ NEW: Business Defaults (optional) */}
        <div className="space-y-3 rounded-xl border border-indigo-100 bg-indigo-50/30 p-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-indigo-900">
              Business defaults (optional)
            </p>
            <p className="mt-1 text-[11px] text-indigo-700/80">
              These auto-fill your upload forms so you can list faster. Skip if not sure — you can add them later.
            </p>
          </div>

          {/* Address */}
          <div className="relative">
            <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400">
              <MapPin size={16} />
            </span>
            <input
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Address (e.g. Block A, Mukuba Main Gate)"
              disabled={isLoading}
              className="w-full rounded-xl border border-gray-200 bg-white py-3 pl-11 pr-4 text-sm text-gray-900 outline-none transition-all placeholder:text-gray-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 disabled:bg-gray-50"
            />
          </div>

          {/* Tagline */}
          <div className="relative">
            <span className="absolute left-3.5 top-3 text-gray-400">
              <Sparkles size={16} />
            </span>
            <textarea
              value={tagline}
              onChange={(e) => setTagline(e.target.value)}
              placeholder="One-line description of your business"
              disabled={isLoading}
              rows={2}
              maxLength={100}
              className="w-full rounded-xl border border-gray-200 bg-white py-3 pl-11 pr-4 text-sm text-gray-900 outline-none transition-all placeholder:text-gray-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 disabled:bg-gray-50 resize-none"
            />
            <span className="absolute bottom-2 right-3 text-[10px] text-gray-400">
              {tagline.length}/100
            </span>
          </div>

          {/* Primary category — depends on provider type */}
          {providerType === "service" ? (
            <div className="relative">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400">
                <Wrench size={16} />
              </span>
              <select
                value={primaryServiceCategory}
                onChange={(e) => setPrimaryServiceCategory(e.target.value)}
                disabled={isLoading}
                className="w-full appearance-none rounded-xl border border-gray-200 bg-white py-3 pl-11 pr-10 text-sm text-gray-900 outline-none transition-all focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 disabled:bg-gray-50"
              >
                <option value="">What's your main service?</option>
                {SERVICE_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.icon} {c.label}
                  </option>
                ))}
              </select>
              <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-400">▾</span>
            </div>
          ) : (
            <div className="relative">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400">
                <ShoppingBag size={16} />
              </span>
              <select
                value={primaryProductCategory}
                onChange={(e) => setPrimaryProductCategory(e.target.value)}
                disabled={isLoading}
                className="w-full appearance-none rounded-xl border border-gray-200 bg-white py-3 pl-11 pr-10 text-sm text-gray-900 outline-none transition-all focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 disabled:bg-gray-50"
              >
                <option value="">What do you mainly sell?</option>
                {PRODUCT_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.icon} {c.label}
                  </option>
                ))}
              </select>
              <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-400">▾</span>
            </div>
          )}

          {/* Payment methods — service only */}
          {providerType === "service" && (
            <div>
              <p className="text-[11px] font-medium text-gray-600 mb-1.5">
                Payment methods you accept
              </p>
              <div className="grid grid-cols-3 gap-2">
                {(["cash", "mobile_money", "bank_transfer"] as PaymentMethod[]).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => togglePaymentMethod(m)}
                    disabled={isLoading}
                    className={`rounded-xl border-2 py-2.5 text-xs font-medium transition-all disabled:opacity-50 ${
                      defaultPaymentMethods.includes(m)
                        ? "border-indigo-500 bg-white text-indigo-900"
                        : "border-gray-100 bg-white text-gray-700 hover:border-gray-200"
                    }`}
                  >
                    {PAYMENT_METHOD_LABELS[m]}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Working hours — service only */}
          {providerType === "service" && (
            <div className="grid grid-cols-2 gap-2">
              <div>
                <p className="text-[11px] font-medium text-gray-600 mb-1">Opens at</p>
                <input
                  type="time"
                  value={workingHoursFrom}
                  onChange={(e) => setWorkingHoursFrom(e.target.value)}
                  disabled={isLoading}
                  className="w-full rounded-xl border border-gray-200 bg-white px-3 py-3 text-sm text-gray-900 outline-none transition-all focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 disabled:bg-gray-50"
                />
              </div>
              <div>
                <p className="text-[11px] font-medium text-gray-600 mb-1">Closes at</p>
                <input
                  type="time"
                  value={workingHoursTo}
                  onChange={(e) => setWorkingHoursTo(e.target.value)}
                  disabled={isLoading}
                  className="w-full rounded-xl border border-gray-200 bg-white px-3 py-3 text-sm text-gray-900 outline-none transition-all focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 disabled:bg-gray-50"
                />
              </div>
            </div>
          )}
        </div>

        {/* ─── Security ─── */}
        <div className="space-y-3">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-gray-400">
            Security
          </p>
          <div className="relative">
            <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400">
              <Lock size={16} />
            </span>
            <input
              type={showPassword ? "text" : "password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password (min. 6 characters)"
              disabled={isLoading}
              className="w-full rounded-xl border border-gray-200 bg-white py-3 pl-11 pr-11 text-sm text-gray-900 outline-none transition-all placeholder:text-gray-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 disabled:bg-gray-50"
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-600"
              aria-label={showPassword ? "Hide password" : "Show password"}
            >
              {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
        </div>

        {/* ─── Terms ─── */}
        <label
          className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 transition-all ${
            acceptedTerms
              ? "border-indigo-500 bg-indigo-50/60"
              : "border-gray-200 bg-white hover:border-gray-300"
          }`}
        >
          <input
            type="checkbox"
            checked={acceptedTerms}
            onChange={(e) => setAcceptedTerms(e.target.checked)}
            disabled={isLoading}
            className="mt-0.5 h-4 w-4 shrink-0 rounded border-gray-300 text-indigo-500 focus:ring-indigo-500"
          />
          <span className="text-xs leading-relaxed text-gray-600">
            I agree to Peza&apos;s{" "}
            <a href="/legal" target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()} className="font-medium text-indigo-600 underline">
              Terms of Service
            </a>{" "}
            and{" "}
            <a href="/legal#privacy" target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()} className="font-medium text-indigo-600 underline">
              Privacy Policy
            </a>
            . I understand Peza only connects me with students and does not handle payments.
          </span>
        </label>

        {/* ─── Submit ─── */}
        <button
          type="submit"
          disabled={isLoading || !acceptedTerms}
          className={`relative w-full rounded-xl bg-gradient-to-r from-indigo-500 to-purple-600 py-3.5 text-sm font-semibold text-white transition-all hover:scale-[1.01] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:scale-100 ${
            canPulse ? "peza-provider-glow" : ""
          }`}
        >
          {isLoading ? (
            <span className="inline-flex items-center gap-2">
              <span className="inline-block h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/40 border-t-white" />
              Creating account...
            </span>
          ) : (
            "Create Provider Account"
          )}
        </button>

        <div className="flex items-center justify-center gap-1.5 text-[11px] text-gray-400">
          <ShieldCheck size={12} className="text-indigo-500" />
          <span>Your data is safe. We never share your details.</span>
        </div>

        <p className="text-center text-xs text-gray-500">
          Already have an account?{" "}
          <button type="button" onClick={() => router.push("/login")} className="font-medium text-indigo-600 hover:underline">
            Log In
          </button>
        </p>
      </form>
    </>
  );
}

/* ──────────────────────────────────────────────── */
/* Sub-components                                  */
/* ──────────────────────────────────────────────── */

function TypeCard({
  active, onClick, icon, title, subtitle,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  title: string;
  subtitle: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`relative rounded-2xl border-2 p-4 text-left transition-all ${
        active ? "border-indigo-500 bg-indigo-50/60 shadow-sm" : "border-gray-100 bg-white hover:border-gray-200"
      }`}
    >
      {active && (
        <span className="absolute right-2 top-2 flex h-5 w-5 items-center justify-center rounded-full bg-indigo-500">
          <Check size={12} className="text-white" strokeWidth={3} />
        </span>
      )}
      <span className={`inline-flex h-10 w-10 items-center justify-center rounded-full transition-colors ${
        active ? "bg-indigo-500 text-white" : "bg-gray-100 text-gray-500"
      }`}>
        {icon}
      </span>
      <p className={`mt-2.5 text-sm font-semibold transition-colors ${active ? "text-indigo-900" : "text-gray-700"}`}>
        {title}
      </p>
      <p className="mt-0.5 text-xs text-gray-500">{subtitle}</p>
    </button>
  );
}

function Field({
  icon, type, value, onChange, placeholder, disabled,
}: {
  icon: React.ReactNode;
  type: string;
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  disabled?: boolean;
}) {
  return (
    <div className="relative">
      <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400">{icon}</span>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        disabled={disabled}
        className="w-full rounded-xl border border-gray-200 bg-white py-3 pl-11 pr-4 text-sm text-gray-900 outline-none transition-all placeholder:text-gray-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 disabled:bg-gray-50"
      />
    </div>
  );
}