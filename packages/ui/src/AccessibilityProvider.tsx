import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type VisionLevel = "normal" | "low" | "very_low" | "blind";
export type TextSize = "normal" | "large" | "very_large";

export interface AccessibilityContextValue {
  /** Current vision impairment level. */
  visionLevel: VisionLevel;
  /** Current text size preference. */
  textSize: TextSize;
  /** Whether audio assistance / screen reader helpers are enabled. */
  audioAssistance: boolean;
  /** Whether dark mode is enabled. */
  darkMode: boolean;
  /** Whether the provider has finished loading persisted preferences. */
  isLoaded: boolean;

  setVisionLevel: (level: VisionLevel) => void;
  setTextSize: (size: TextSize) => void;
  toggleAudioAssistance: () => void;
  toggleDarkMode: () => void;
}

// ---------------------------------------------------------------------------
// Storage keys
// ---------------------------------------------------------------------------

const STORAGE_PREFIX = "@voir_ensemble_a11y_";
const KEYS = {
  visionLevel: `${STORAGE_PREFIX}vision_level`,
  textSize: `${STORAGE_PREFIX}text_size`,
  audioAssistance: `${STORAGE_PREFIX}audio_assistance`,
  darkMode: `${STORAGE_PREFIX}dark_mode`,
} as const;

// ---------------------------------------------------------------------------
// Defaults
// ---------------------------------------------------------------------------

const DEFAULT_PREFS: Pick<
  AccessibilityContextValue,
  "visionLevel" | "textSize" | "audioAssistance" | "darkMode"
> = {
  visionLevel: "normal",
  textSize: "normal",
  audioAssistance: false,
  darkMode: false,
};

// ---------------------------------------------------------------------------
// Context
// ---------------------------------------------------------------------------

const AccessibilityContext = createContext<AccessibilityContextValue | null>(
  null,
);

// ---------------------------------------------------------------------------
// Provider
// ---------------------------------------------------------------------------

export interface AccessibilityProviderProps {
  children: React.ReactNode;
}

export function AccessibilityProvider({
  children,
}: AccessibilityProviderProps) {
  const [visionLevel, _setVisionLevel] = useState<VisionLevel>(
    DEFAULT_PREFS.visionLevel,
  );
  const [textSize, _setTextSize] = useState<TextSize>(DEFAULT_PREFS.textSize);
  const [audioAssistance, _setAudioAssistance] = useState<boolean>(
    DEFAULT_PREFS.audioAssistance,
  );
  const [darkMode, _setDarkMode] = useState<boolean>(DEFAULT_PREFS.darkMode);
  const [isLoaded, setIsLoaded] = useState(false);

  // -- Load persisted prefs on mount ----------------------------------------

  useEffect(() => {
    (async () => {
      try {
        const [storedVision, storedText, storedAudio, storedDark] =
          await AsyncStorage.multiGet([
            KEYS.visionLevel,
            KEYS.textSize,
            KEYS.audioAssistance,
            KEYS.darkMode,
          ]);

        if (storedVision[1]) {
          _setVisionLevel(storedVision[1] as VisionLevel);
        }
        if (storedText[1]) {
          _setTextSize(storedText[1] as TextSize);
        }
        if (storedAudio[1] !== null && storedAudio[1] !== undefined) {
          _setAudioAssistance(storedAudio[1] === "true");
        }
        if (storedDark[1] !== null && storedDark[1] !== undefined) {
          _setDarkMode(storedDark[1] === "true");
        }
      } catch {
        // Silently use defaults when storage is unavailable
      } finally {
        setIsLoaded(true);
      }
    })();
  }, []);

  // -- Setters with persistence ---------------------------------------------

  const setVisionLevel = useCallback((level: VisionLevel) => {
    _setVisionLevel(level);
    AsyncStorage.setItem(KEYS.visionLevel, level).catch(() => {});
  }, []);

  const setTextSize = useCallback((size: TextSize) => {
    _setTextSize(size);
    AsyncStorage.setItem(KEYS.textSize, size).catch(() => {});
  }, []);

  const toggleAudioAssistance = useCallback(() => {
    _setAudioAssistance((prev) => {
      const next = !prev;
      AsyncStorage.setItem(KEYS.audioAssistance, String(next)).catch(() => {});
      return next;
    });
  }, []);

  const toggleDarkMode = useCallback(() => {
    _setDarkMode((prev) => {
      const next = !prev;
      AsyncStorage.setItem(KEYS.darkMode, String(next)).catch(() => {});
      return next;
    });
  }, []);

  // -- Memoised context value -----------------------------------------------

  const value = useMemo<AccessibilityContextValue>(
    () => ({
      visionLevel,
      textSize,
      audioAssistance,
      darkMode,
      isLoaded,
      setVisionLevel,
      setTextSize,
      toggleAudioAssistance,
      toggleDarkMode,
    }),
    [
      visionLevel,
      textSize,
      audioAssistance,
      darkMode,
      isLoaded,
      setVisionLevel,
      setTextSize,
      toggleAudioAssistance,
      toggleDarkMode,
    ],
  );

  return (
    <AccessibilityContext.Provider value={value}>
      {children}
    </AccessibilityContext.Provider>
  );
}

// ---------------------------------------------------------------------------
// Hook
// ---------------------------------------------------------------------------

export function useAccessibilityContext(): AccessibilityContextValue {
  const ctx = useContext(AccessibilityContext);
  if (!ctx) {
    throw new Error(
      "useAccessibilityContext must be used within an <AccessibilityProvider>.",
    );
  }
  return ctx;
}
