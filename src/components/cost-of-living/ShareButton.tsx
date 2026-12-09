// src/components/cost-of-living/ShareButton.tsx
"use client";

import { useState } from "react";
import { Share2, Check } from "lucide-react";
import { toast } from "sonner";

interface ShareButtonProps {
  campusName: string;
  total: number;
}

export function ShareButton({ campusName, total }: ShareButtonProps) {
  const [shared, setShared] = useState(false);

  async function handleShare() {
    const url = typeof window !== "undefined" ? window.location.href : "";
    const text = `My estimated monthly cost at ${campusName}: K${total.toLocaleString()} — see the full breakdown on Peza:`;

    try {
      if (typeof navigator !== "undefined" && (navigator as any).share) {
        await (navigator as any).share({ title: `Cost of living at ${campusName}`, text, url });
        return;
      }
      await navigator.clipboard.writeText(`${text}\n${url}`);
      setShared(true);
      toast.success("Link copied — share on WhatsApp!");
      setTimeout(() => setShared(false), 2000);
    } catch {
      // silent
    }
  }

  return (
    <button
      type="button"
      onClick={handleShare}
      className="inline-flex items-center gap-1.5 rounded-full bg-white/20 px-4 py-2 text-xs font-semibold text-white backdrop-blur transition-colors hover:bg-white/30"
    >
      {shared ? <Check size={14} /> : <Share2 size={14} />}
      {shared ? "Copied!" : "Share this budget"}
    </button>
  );
}