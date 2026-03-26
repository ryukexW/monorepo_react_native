import React, { useCallback, useEffect, useRef, useState } from "react";
import { Pressable, View } from "react-native";
import { Audio, type AVPlaybackStatus } from "expo-av";
import * as Haptics from "expo-haptics";
import { Text } from "./Text";
import { useAccessibilityContext } from "./AccessibilityProvider";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface AudioPlayerProps {
  /** URI of the audio file to play. */
  uri: string;
  /** NativeWind className. */
  className?: string;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function formatTime(millis: number): string {
  const totalSeconds = Math.floor(millis / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function AudioPlayer({ uri, className = "" }: AudioPlayerProps) {
  const { darkMode } = useAccessibilityContext();
  const soundRef = useRef<Audio.Sound | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [positionMillis, setPositionMillis] = useState(0);
  const [durationMillis, setDurationMillis] = useState(0);
  const [isLoaded, setIsLoaded] = useState(false);

  // -- Load sound on mount --------------------------------------------------

  useEffect(() => {
    let mounted = true;

    const loadSound = async () => {
      try {
        await Audio.setAudioModeAsync({
          playsInSilentModeIOS: true,
          staysActiveInBackground: false,
        });

        const { sound } = await Audio.Sound.createAsync(
          { uri },
          { shouldPlay: false },
          (status: AVPlaybackStatus) => {
            if (!mounted) return;
            if (status.isLoaded) {
              setPositionMillis(status.positionMillis);
              setDurationMillis(status.durationMillis ?? 0);
              setIsPlaying(status.isPlaying);
              setIsLoaded(true);

              if (status.didJustFinish) {
                setIsPlaying(false);
                setPositionMillis(0);
              }
            }
          },
        );

        soundRef.current = sound;
      } catch {
        // Audio load failed silently
      }
    };

    loadSound();

    return () => {
      mounted = false;
      soundRef.current?.unloadAsync().catch(() => {});
    };
  }, [uri]);

  // -- Play / Pause ---------------------------------------------------------

  const togglePlayback = useCallback(async () => {
    if (!soundRef.current) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});

    try {
      if (isPlaying) {
        await soundRef.current.pauseAsync();
      } else {
        // If at end, restart
        if (positionMillis >= durationMillis && durationMillis > 0) {
          await soundRef.current.setPositionAsync(0);
        }
        await soundRef.current.playAsync();
      }
    } catch {
      // Playback control failed silently
    }
  }, [isPlaying, positionMillis, durationMillis]);

  // -- Progress fraction ----------------------------------------------------

  const progress =
    durationMillis > 0 ? (positionMillis / durationMillis) * 100 : 0;

  return (
    <View
      className={`flex-row items-center min-h-touch ${className}`}
      accessibilityRole="adjustable"
      accessibilityLabel={`Lecteur audio. ${
        isPlaying ? "En lecture" : "En pause"
      }. ${formatTime(positionMillis)} sur ${formatTime(durationMillis)}`}
      accessibilityHint="Appuyez pour lire ou mettre en pause"
    >
      {/* Play/Pause button */}
      <Pressable
        onPress={togglePlayback}
        disabled={!isLoaded}
        accessibilityRole="button"
        accessibilityLabel={isPlaying ? "Pause" : "Lecture"}
        accessibilityState={{ disabled: !isLoaded }}
        className="min-w-touch min-h-touch items-center justify-center rounded-full bg-beneficiary-500 mr-3"
      >
        <Text variant="body" className="text-white font-bold">
          {isPlaying ? "\u23F8" : "\u25B6"}
        </Text>
      </Pressable>

      {/* Progress bar + timestamps */}
      <View className="flex-1">
        {/* Track */}
        <View
          className={`h-2 rounded-full overflow-hidden ${
            darkMode ? "bg-neutral-700" : "bg-neutral-200"
          }`}
        >
          <View
            className="h-full rounded-full bg-beneficiary-500"
            style={{ width: `${progress}%` }}
          />
        </View>

        {/* Timestamps */}
        <View className="flex-row justify-between mt-1">
          <Text
            variant="caption"
            className={darkMode ? "text-neutral-400" : "text-neutral-500"}
          >
            {formatTime(positionMillis)}
          </Text>
          <Text
            variant="caption"
            className={darkMode ? "text-neutral-400" : "text-neutral-500"}
          >
            {formatTime(durationMillis)}
          </Text>
        </View>
      </View>
    </View>
  );
}
