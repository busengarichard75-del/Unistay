// src/components/admin/tabs/MapControlTab.tsx
"use client";

import { useState, useEffect } from "react";
import { AdminMapEditor } from "@/components/admin/AdminMapEditor";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { toast } from "sonner";
import { Settings, Save, Eye, EyeOff, MapPin, Loader2 } from "lucide-react";

export function MapControlTab() {
  const [isMapEnabled, setIsMapEnabled] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [showSettings, setShowSettings] = useState(false);

  // Load current settings from Firestore
  useEffect(() => {
    const loadSettings = async () => {
      try {
        const snap = await getDoc(doc(db, "settings", "mapConfig"));
        if (snap.exists()) {
          setIsMapEnabled(snap.data().isMapEnabled ?? true);
        }
      } catch (error) {
        console.error("Failed to load map settings:", error);
      } finally {
        setIsLoading(false);
      }
    };
    loadSettings();
  }, []);

  const handleSaveSettings = async () => {
    setIsSaving(true);
    try {
      await setDoc(doc(db, "settings", "mapConfig"), {
        isMapEnabled,
        updatedAt: Date.now(),
      }, { merge: true });
      toast.success("Map settings saved!");
      setShowSettings(false);
    } catch (error) {
      toast.error("Failed to save settings.");
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return <div className="flex h-64 items-center justify-center"><Loader2 className="animate-spin text-gray-400" /></div>;
  }

  return (
    <div className="space-y-4">
      {/* Top Control Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
        <div>
          <h2 className="text-lg font-bold text-gray-900 flex items-center gap-2">
            <MapPin className="text-[var(--nexora-primary)]" size={20} />
            Peza GPS & Map Control
          </h2>
          <p className="text-xs text-gray-500 mt-1">Manage campus pins, food spots, and map visibility.</p>
        </div>
        
        <button
          onClick={() => setShowSettings(!showSettings)}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-bold transition-colors ${
            showSettings ? "bg-gray-100 text-gray-700" : "bg-indigo-50 text-indigo-700 hover:bg-indigo-100"
          }`}
        >
          <Settings size={16} />
          {showSettings ? "Close Settings" : "Map Settings"}
        </button>
      </div>

      {/* Settings Panel (Collapsible) */}
      {showSettings && (
        <div className="rounded-xl border border-indigo-100 bg-indigo-50/50 p-4 shadow-sm animate-in fade-in slide-in-from-top-2">
          <h3 className="text-sm font-bold text-indigo-900 mb-3">Global Settings</h3>
          
          <div className="space-y-4">
            <div className="flex items-center justify-between rounded-lg border border-indigo-100 bg-white p-3">
              <div>
                <p className="text-sm font-semibold text-gray-900">Public Map Visibility</p>
                <p className="text-xs text-gray-500">Allow students to view the GPS map on the main site.</p>
              </div>
              <button
                onClick={() => setIsMapEnabled(!isMapEnabled)}
                className={`flex h-8 w-14 items-center rounded-full p-1 transition-colors ${
                  isMapEnabled ? "bg-[var(--nexora-success)]" : "bg-gray-300"
                }`}
              >
                <div className={`flex h-6 w-6 items-center justify-center rounded-full bg-white shadow-sm transition-transform ${
                  isMapEnabled ? "translate-x-6" : "translate-x-0"
                }`}>
                  {isMapEnabled ? <Eye size={12} className="text-green-600" /> : <EyeOff size={12} className="text-gray-400" />}
                </div>
              </button>
            </div>

            <div className="flex justify-end">
              <button
                onClick={handleSaveSettings}
                disabled={isSaving}
                className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-bold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-50"
              >
                {isSaving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
                Save Settings
              </button>
            </div>
          </div>
        </div>
      )}

      {/* The Map Editor */}
      <div className="rounded-xl border border-gray-200 bg-white shadow-sm overflow-hidden">
        <AdminMapEditor />
      </div>
    </div>
  );
}