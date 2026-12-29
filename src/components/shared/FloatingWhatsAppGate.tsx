// src/components/shared/FloatingWhatsAppGate.tsx
"use client";

import { useFeatureFlags } from "@/components/providers/FeatureFlagsProvider";
import { FloatingWhatsAppButton } from "@/components/FloatingWhatsAppButton";

export function FloatingWhatsAppGate() {
  const flags = useFeatureFlags();
  if (!flags.whatsapp_buttons) return null;
  return <FloatingWhatsAppButton />;
}