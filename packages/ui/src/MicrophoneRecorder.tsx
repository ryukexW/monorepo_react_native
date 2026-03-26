import React, { useCallback, useEffect, useRef, useState } from "react";
import { Animated, Pressable, View, AccessibilityInfo } from "react-native";
import { Audio } from "expo-av";
import * as Haptics from "expo-haptics";
import { Text } from "./Text";
import { useAccessibilityContext } from "./AccessibilityProvider";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface MicrophoneRecorderProps {
  /** Called with the recording URI when the user finishes recording. */
  onRecordingComplete: (uri: string) => void;
  /** Called when recording starts. */
  onRecordingStart?: () => void;
  /** Max recording duration in seconds. Defaults to 120 (2 min). */
  maxDuration?: number;
  /** NativeWind className. */
  className?: string;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function formatSeconds(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function MicrophoneRecorder({
  onRecordingComplete,
  onRecordingStart,
  maxDuration = 120,
  className = "",
}: MicrophoneRecorderProps) {
  const { darkMode } = useAccessibilityContext();
  const recordingRef = useRef<Audio.Recording | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval>>();

  const [isRecording, setIsRecording] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [hasPermission, setHasPermission] = useState<boolean | null>(null);

  // Pulsing animation rings
  const pulseAnim1 = useRef(new Animated.Value(1)).current;
  const pulseAnim2 = useRef(new Animated.Value(1)).current;
  const pulseOpacity1 = useRef(new Animated.Value(0.6)).current;
  const pulseOpacity2 = useRef(new Animated.Value(0.4)).current;

  // -- Request permission ---------------------------------------------------

  useEffect(() => {
    (async () => {
      const { status } = await Audio.requestPermissionsAsync();
      setHasPermission(status === "granted");
    })();
  }, []);

  // -- Pulse animation loop -------------------------------------------------

  useEffect(() => {
    if (!isRecording) {
      pulseAnim1.setValue(1);
      pulseAnim2.setValue(1);
      pulseOpacity1.setValue(0.6);
      pulseOpacity2.setValue(0.4);
      return;
    }

    const loop = Animated.loop(
      Animated.parallel([
        Animated.sequence([
          Animated.parallel([
            Animated.timing(pulseAnim1, {
              toValue: 1.8,
              duration: 1200,
              useNativeDriver: true,
            }),
            Animated.timing(pulseOpacity1, {
              toValue: 0,
              duration: 1200,
              useNativeDriver: true,
            }),
          ]),
          Animated.parallel([
            Animated.timing(pulseAnim1, {
              toValue: 1,
              duration: 0,
              useNativeDriver: true,
            }),
            Animated.timing(pulseOpacity1, {
              toValue: 0.6,
              duration: 0,
              useNativeDriver: true,
            }),
          ]),
        ]),
        Animated.sequence([
          Animated.delay(400),
          Animated.parallel([
            Animated.timing(pulseAnim2, {
              toValue: 2.2,
              duration: 1200,
              useNativeDriver: true,
            }),
            Animated.timing(pulseOpacity2, {
              toValue: 0,
              duration: 1200,
              useNativeDriver: true,
            }),
          ]),
          Animated.parallel([
            Animated.timing(pulseAnim2, {
              toValue: 1,
              duration: 0,
              useNativeDriver: true,
            }),
            Animated.timing(pulseOpacity2, {
              toValue: 0.4,
              duration: 0,
              useNativeDriver: true,
            }),
          ]),
        ]),
      ]),
    );

    loop.start();
    return () => loop.stop();
  }, [isRecording, pulseAnim1, pulseAnim2, pulseOpacity1, pulseOpacity2]);

  // -- Timer ----------------------------------------------------------------

  useEffect(() => {
    if (isRecording) {
      setElapsed(0);
      timerRef.current = setInterval(() => {
        setElapsed((prev) => {
          const next = prev + 1;
          if (next >= maxDuration) {
            stopRecording();
          }
          return next;
        });
      }, 1000);
    } else {
      if (timerRef.current) clearInterval(timerRef.current);
    }

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [isRecording, maxDuration]);

  // -- Start recording ------------------------------------------------------

  const startRecording = useCallback(async () => {
    if (!hasPermission) {
      AccessibilityInfo.announceForAccessibility(
        "Permission microphone requise",
      );
      return;
    }

    try {
      await Audio.setAudioModeAsync({
        allowsRecordingIOS: true,
        playsInSilentModeIOS: true,
      });

      const recording = new Audio.Recording();
      await recording.prepareToRecordAsync(
        Audio.RecordingOptionsPresets.HIGH_QUALITY,
      );
      await recording.startAsync();
      recordingRef.current = recording;
      setIsRecording(true);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
      AccessibilityInfo.announceForAccessibility("Enregistrement en cours");
      onRecordingStart?.();
    } catch {
      AccessibilityInfo.announceForAccessibility(
        "Erreur lors du demarrage de l'enregistrement",
      );
    }
  }, [hasPermission, onRecordingStart]);

  // -- Stop recording -------------------------------------------------------

  const stopRecording = useCallback(async () => {
    if (!recordingRef.current) return;

    try {
      await recordingRef.current.stopAndUnloadAsync();
      const uri = recordingRef.current.getURI();
      recordingRef.current = null;
      setIsRecording(false);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
        () => {},
      );
      AccessibilityInfo.announceForAccessibility("Enregistrement termine");

      if (uri) {
        onRecordingComplete(uri);
      }
    } catch {
      setIsRecording(false);
      AccessibilityInfo.announceForAccessibility(
        "Erreur lors de l'arret de l'enregistrement",
      );
    }
  }, [onRecordingComplete]);

  // -- Toggle ---------------------------------------------------------------

  const handlePress = useCallback(() => {
    if (isRecording) {
      stopRecording();
    } else {
      startRecording();
    }
  }, [isRecording, startRecording, stopRecording]);

  const buttonSize = "w-20 h-20";
  const ringBase = "absolute rounded-full bg-beneficiary-500";

  return (
    <View
      className={`items-center ${className}`}
      accessibilityRole="button"
      accessibilityLabel={
        isRecording
          ? `Enregistrement en cours, ${formatSeconds(elapsed)}. Appuyez pour arreter.`
          : "Microphone. Appuyez pour enregistrer."
      }
      accessibilityState={{ busy: isRecording }}
    >
      {/* Pulsing rings (only when recording) */}
      <View className="items-center justify-center" style={{ width: 120, height: 120 }}>
        {isRecording && (
          <>
            <Animated.View
              className={`${ringBase}`}
              style={{
                width: 80,
                height: 80,
                borderRadius: 40,
                position: "absolute",
                transform: [{ scale: pulseAnim1 }],
                opacity: pulseOpacity1,
              }}
            />
            <Animated.View
              className={`${ringBase}`}
              style={{
                width: 80,
                height: 80,
                borderRadius: 40,
                position: "absolute",
                transform: [{ scale: pulseAnim2 }],
                opacity: pulseOpacity2,
              }}
            />
          </>
        )}

        {/* Main mic button */}
        <Pressable
          onPress={handlePress}
          disabled={hasPermission === false}
          accessibilityRole="button"
          accessibilityLabel={isRecording ? "Arreter l'enregistrement" : "Commencer l'enregistrement"}
          className={`${buttonSize} rounded-full items-center justify-center ${
            isRecording ? "bg-danger-500" : "bg-beneficiary-500"
          } shadow-card z-10`}
        >
          <Text variant="heading" className="text-white">
            {isRecording ? "\u23F9" : "\u{1F3A4}"}
          </Text>
        </Pressable>
      </View>

      {/* Timer */}
      {isRecording && (
        <Text
          variant="body"
          className={`mt-3 font-mono ${darkMode ? "text-neutral-200" : "text-neutral-700"}`}
          accessibilityLiveRegion="polite"
        >
          {formatSeconds(elapsed)} / {formatSeconds(maxDuration)}
        </Text>
      )}

      {/* Permission error */}
      {hasPermission === false && (
        <Text variant="caption" className="mt-2 text-danger-500" accessibilityRole="alert">
          Permission microphone requise
        </Text>
      )}
    </View>
  );
}
