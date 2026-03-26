import { useCallback, useEffect, useRef } from "react";
import {
  useAccessibilityContext,
  type VisionLevel,
  type TextSize,
} from "@voir-ensemble/ui";
import { useSupabaseClient } from "./useAuth";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface UseAccessibilityReturn {
  /** Current vision impairment level. */
  visionLevel: VisionLevel;
  /** Current text size preference. */
  textSize: TextSize;
  /** Whether audio assistance is enabled. */
  audioAssistance: boolean;
  /** Whether dark mode is enabled. */
  darkMode: boolean;
  /** Whether preferences are loaded from storage. */
  isLoaded: boolean;

  setVisionLevel: (level: VisionLevel) => void;
  setTextSize: (size: TextSize) => void;
  toggleAudioAssistance: () => void;
  toggleDarkMode: () => void;
  /** Sync current preferences to Supabase profile. */
  syncToProfile: (userId: string) => Promise<void>;
}

// ---------------------------------------------------------------------------
// Hook
// ---------------------------------------------------------------------------

export function useAccessibility(): UseAccessibilityReturn {
  const ctx = useAccessibilityContext();
  const client = useSupabaseClient();
  const debounceRef = useRef<ReturnType<typeof setTimeout>>();

  // -- Debounced sync to Supabase profile -----------------------------------

  const syncToProfile = useCallback(
    async (userId: string) => {
      try {
        await client
          .from("profiles")
          .update({
            accessibility_prefs: {
              vision_level: ctx.visionLevel,
              text_size: ctx.textSize,
              audio_assistance: ctx.audioAssistance,
              dark_mode: ctx.darkMode,
            },
          })
          .eq("user_id", userId);
      } catch {
        // Non-critical: preferences are also persisted locally in AsyncStorage
      }
    },
    [client, ctx.visionLevel, ctx.textSize, ctx.audioAssistance, ctx.darkMode],
  );

  // Auto-sync when preferences change (debounced)
  useEffect(() => {
    if (!ctx.isLoaded) return;

    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
    }

    debounceRef.current = setTimeout(async () => {
      // Only sync if user is authenticated
      const {
        data: { user },
      } = await client.auth.getUser();
      if (user) {
        syncToProfile(user.id);
      }
    }, 2000);

    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [
    ctx.visionLevel,
    ctx.textSize,
    ctx.audioAssistance,
    ctx.darkMode,
    ctx.isLoaded,
    client,
    syncToProfile,
  ]);

  return {
    visionLevel: ctx.visionLevel,
    textSize: ctx.textSize,
    audioAssistance: ctx.audioAssistance,
    darkMode: ctx.darkMode,
    isLoaded: ctx.isLoaded,
    setVisionLevel: ctx.setVisionLevel,
    setTextSize: ctx.setTextSize,
    toggleAudioAssistance: ctx.toggleAudioAssistance,
    toggleDarkMode: ctx.toggleDarkMode,
    syncToProfile,
  };
}
