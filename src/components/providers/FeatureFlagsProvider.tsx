// src/components/providers/FeatureFlagsProvider.tsx
"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  ReactNode,
} from "react";
import { doc, onSnapshot } from "firebase/firestore";
import { db } from "@/lib/firebase";
import {
  DEFAULT_FEATURES,
  FeatureFlags,
  readFlagsFromSettings,
} from "@/lib/featureFlags";

interface FeatureFlagsContextProps {
  flags: FeatureFlags;
  isLoading: boolean;
}

const FeatureFlagsContext = createContext<FeatureFlagsContextProps>({
  flags: DEFAULT_FEATURES,
  isLoading: true,
});

export function FeatureFlagsProvider({ children }: { children: ReactNode }) {
  const [flags, setFlags] = useState<FeatureFlags>(DEFAULT_FEATURES);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let unsub: (() => void) | null = null;
    try {
      unsub = onSnapshot(
        doc(db, "settings", "main"),
        (snap) => {
          if (snap.exists()) {
            setFlags(readFlagsFromSettings(snap.data()));
          } else {
            setFlags(DEFAULT_FEATURES);
          }
          setIsLoading(false);
        },
        (err) => {
          console.warn(
            "[FeatureFlags] Listener failed (using defaults):",
            err
          );
          setIsLoading(false);
        }
      );
    } catch (err) {
      console.warn("[FeatureFlags] Setup failed:", err);
      setIsLoading(false);
    }
    return () => {
      if (unsub) unsub();
    };
  }, []);

  return (
    <FeatureFlagsContext.Provider value={{ flags, isLoading }}>
      {children}
    </FeatureFlagsContext.Provider>
  );
}

export function useFeatureFlags(): FeatureFlags {
  return useContext(FeatureFlagsContext).flags;
}

export function useFeatureFlagsLoading(): boolean {
  return useContext(FeatureFlagsContext).isLoading;
}