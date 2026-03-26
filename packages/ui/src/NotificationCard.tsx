import React from "react";
import { Pressable, View } from "react-native";
import { Text } from "./Text";
import { Button } from "./Button";
import { useAccessibilityContext } from "./AccessibilityProvider";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type NotificationType =
  | "mission_request"
  | "mission_accepted"
  | "mission_started"
  | "mission_completed"
  | "mission_cancelled"
  | "mission_reminder"
  | "new_message"
  | "verification_approved"
  | "verification_rejected"
  | "report_update"
  | "system";

export interface NotificationAction {
  label: string;
  onPress: () => void;
  variant?: "filled" | "outlined" | "ghost";
  color?: "primary" | "secondary" | "danger" | "neutral";
}

export interface NotificationCardProps {
  /** Notification type determines left border colour and icon. */
  type: NotificationType;
  /** Title text. */
  title: string;
  /** Description / body text. */
  description: string;
  /** Human-readable timestamp. */
  timestamp: string;
  /** Whether this notification has been read. */
  isRead?: boolean;
  /** Optional action buttons (Accept/Refuse/Evaluer). */
  actions?: NotificationAction[];
  /** Called when the card itself is pressed. */
  onPress?: () => void;
  /** NativeWind className. */
  className?: string;
}

// ---------------------------------------------------------------------------
// Colour mapping
// ---------------------------------------------------------------------------

const TYPE_BORDER_COLOR: Record<NotificationType, string> = {
  mission_request: "border-l-beneficiary-500",
  mission_accepted: "border-l-success-500",
  mission_started: "border-l-volunteer-500",
  mission_completed: "border-l-success-500",
  mission_cancelled: "border-l-danger-500",
  mission_reminder: "border-l-warning-500",
  new_message: "border-l-volunteer-500",
  verification_approved: "border-l-success-500",
  verification_rejected: "border-l-danger-500",
  report_update: "border-l-warning-500",
  system: "border-l-neutral-500",
};

const TYPE_ICONS: Record<NotificationType, string> = {
  mission_request: "\u{1F91D}",
  mission_accepted: "\u2713",
  mission_started: "\u25B6",
  mission_completed: "\u2B50",
  mission_cancelled: "\u2717",
  mission_reminder: "\u{1F514}",
  new_message: "\u{1F4AC}",
  verification_approved: "\u{1F6E1}",
  verification_rejected: "\u26A0",
  report_update: "\u{1F4CB}",
  system: "\u2139",
};

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function NotificationCard({
  type,
  title,
  description,
  timestamp,
  isRead = false,
  actions,
  onPress,
  className = "",
}: NotificationCardProps) {
  const { darkMode } = useAccessibilityContext();

  const borderColor = TYPE_BORDER_COLOR[type];
  const icon = TYPE_ICONS[type];
  const bgColor = isRead
    ? darkMode
      ? "bg-surface-dark-card"
      : "bg-surface-white"
    : darkMode
      ? "bg-surface-dark-card"
      : "bg-beneficiary-50/30";
  const unreadDot = !isRead;

  const Wrapper = onPress ? Pressable : View;
  const wrapperProps = onPress
    ? {
        onPress,
        accessibilityRole: "button" as const,
        accessibilityLabel: `${title}. ${description}. ${timestamp}${!isRead ? ". Non lu" : ""}`,
        accessibilityHint: "Appuyez pour voir les details",
      }
    : {
        accessibilityRole: "text" as const,
        accessibilityLabel: `${title}. ${description}. ${timestamp}${!isRead ? ". Non lu" : ""}`,
      };

  return (
    <Wrapper
      {...wrapperProps}
      className={`rounded-card border-l-4 ${borderColor} ${bgColor} p-4 shadow-card ${className}`}
    >
      <View className="flex-row">
        {/* Icon */}
        <View
          className="w-10 h-10 rounded-full bg-neutral-100 dark:bg-neutral-700 items-center justify-center mr-3"
          accessibilityElementsHidden
        >
          <Text variant="body">{icon}</Text>
        </View>

        {/* Content */}
        <View className="flex-1">
          <View className="flex-row items-start justify-between">
            <Text
              variant="label"
              className={`flex-1 mr-2 ${darkMode ? "text-neutral-100" : "text-neutral-900"}`}
            >
              {title}
            </Text>
            {unreadDot && (
              <View
                className="w-2.5 h-2.5 rounded-full bg-beneficiary-500 mt-1.5"
                accessibilityLabel="Non lu"
              />
            )}
          </View>

          <Text
            variant="body-sm"
            className={`mt-1 ${darkMode ? "text-neutral-300" : "text-neutral-600"}`}
            numberOfLines={2}
          >
            {description}
          </Text>

          <Text
            variant="caption"
            className={`mt-1.5 ${darkMode ? "text-neutral-500" : "text-neutral-400"}`}
          >
            {timestamp}
          </Text>
        </View>
      </View>

      {/* Actions */}
      {actions && actions.length > 0 && (
        <View className="flex-row gap-2 mt-3 ml-13">
          {actions.map((action, idx) => (
            <Button
              key={idx}
              label={action.label}
              variant={action.variant ?? "outlined"}
              color={action.color ?? "primary"}
              size="sm"
              onPress={action.onPress}
            />
          ))}
        </View>
      )}
    </Wrapper>
  );
}
