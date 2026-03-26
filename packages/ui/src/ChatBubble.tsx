import React from "react";
import { View } from "react-native";
import { Text } from "./Text";
import { Avatar, type AvatarRole } from "./Avatar";
import { AudioPlayer } from "./AudioPlayer";
import { useAccessibilityContext } from "./AccessibilityProvider";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface ChatBubbleProps {
  /** Whether this message was sent by the current user. */
  isOutgoing: boolean;
  /** Text content. Null if voice-only. */
  content?: string | null;
  /** Voice message URI. */
  voiceUrl?: string | null;
  /** Sender display name (for incoming messages). */
  senderName?: string;
  /** Sender avatar URL (for incoming messages). */
  senderAvatar?: string | null;
  /** Sender role for avatar colouring. */
  senderRole?: AvatarRole;
  /** Timestamp string. */
  timestamp: string;
  /** Whether this is a system message. */
  isSystem?: boolean;
  /** NativeWind className. */
  className?: string;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function ChatBubble({
  isOutgoing,
  content,
  voiceUrl,
  senderName = "",
  senderAvatar,
  senderRole,
  timestamp,
  isSystem = false,
  className = "",
}: ChatBubbleProps) {
  const { darkMode } = useAccessibilityContext();

  // -- System message -------------------------------------------------------

  if (isSystem) {
    return (
      <View
        className={`items-center py-2 px-4 ${className}`}
        accessibilityRole="text"
        accessibilityLabel={`Message systeme: ${content ?? ""}`}
      >
        <View
          className={`px-4 py-2 rounded-pill ${
            darkMode ? "bg-neutral-700" : "bg-neutral-100"
          }`}
        >
          <Text
            variant="caption"
            className={`italic ${darkMode ? "text-neutral-400" : "text-neutral-500"}`}
          >
            {content}
          </Text>
        </View>
      </View>
    );
  }

  // -- Message layout -------------------------------------------------------

  const alignment = isOutgoing ? "items-end" : "items-start";
  const bubbleBg = isOutgoing
    ? "bg-beneficiary-500"
    : darkMode
      ? "bg-surface-dark-card"
      : "bg-surface-white";
  const bubbleBorder = isOutgoing
    ? ""
    : darkMode
      ? "border border-neutral-600"
      : "border border-neutral-200";
  const textColor = isOutgoing
    ? "text-white"
    : darkMode
      ? "text-neutral-100"
      : "text-neutral-900";
  const timestampColor = isOutgoing
    ? "text-white/70"
    : darkMode
      ? "text-neutral-500"
      : "text-neutral-400";

  const messageType = voiceUrl ? "Message vocal" : "Message texte";
  const accessibilityText = `${
    isOutgoing ? "Vous" : senderName
  }, ${messageType}: ${content ?? "audio"}, ${timestamp}`;

  return (
    <View className={`${alignment} mb-3 ${className}`}>
      <View
        className={`flex-row ${isOutgoing ? "flex-row-reverse" : "flex-row"} max-w-[85%]`}
        accessibilityRole="text"
        accessibilityLabel={accessibilityText}
      >
        {/* Avatar for incoming */}
        {!isOutgoing && (
          <View className="mr-2 self-end">
            <Avatar
              name={senderName}
              imageUrl={senderAvatar}
              role={senderRole}
              size="sm"
            />
          </View>
        )}

        {/* Bubble */}
        <View className={`rounded-card p-3 ${bubbleBg} ${bubbleBorder} shadow-card flex-shrink`}>
          {/* Sender name for incoming */}
          {!isOutgoing && senderName && (
            <Text variant="caption" className={`font-semibold mb-1 ${textColor}`}>
              {senderName}
            </Text>
          )}

          {/* Text content */}
          {content && (
            <Text variant="body-sm" className={textColor}>
              {content}
            </Text>
          )}

          {/* Voice player */}
          {voiceUrl && (
            <View className={content ? "mt-2" : ""}>
              <AudioPlayer uri={voiceUrl} />
            </View>
          )}

          {/* Timestamp */}
          <Text variant="caption" className={`mt-1 self-end ${timestampColor}`}>
            {timestamp}
          </Text>
        </View>
      </View>
    </View>
  );
}
