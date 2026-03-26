import React from "react";
import { Image, View } from "react-native";
import { Text } from "./Text";
import { useAccessibilityContext } from "./AccessibilityProvider";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type AvatarRole = "beneficiary" | "volunteer";
export type AvatarSize = "sm" | "md" | "lg" | "xl";

export interface AvatarProps {
  /** Image URI. Falls back to initials if missing. */
  imageUrl?: string | null;
  /** Display name used for initials fallback and accessibility. */
  name: string;
  /** User role determines ring colour. */
  role?: AvatarRole;
  /** Whether the user is verified (shows checkmark). */
  verified?: boolean;
  /** Size of the avatar. Defaults to "md". */
  size?: AvatarSize;
  /** NativeWind className. */
  className?: string;
}

// ---------------------------------------------------------------------------
// Size mapping
// ---------------------------------------------------------------------------

const SIZE_MAP: Record<AvatarSize, { container: string; text: string; badge: string; check: string }> = {
  sm: {
    container: "w-8 h-8",
    text: "text-[12px]",
    badge: "w-3 h-3 -bottom-0.5 -right-0.5",
    check: "w-3 h-3 -top-0.5 -right-0.5",
  },
  md: {
    container: "w-11 h-11",
    text: "text-[16px]",
    badge: "w-4 h-4 -bottom-0.5 -right-0.5",
    check: "w-4 h-4 -top-0.5 -right-0.5",
  },
  lg: {
    container: "w-16 h-16",
    text: "text-[22px]",
    badge: "w-5 h-5 -bottom-0.5 -right-0.5",
    check: "w-5 h-5 -top-0.5 -right-0.5",
  },
  xl: {
    container: "w-24 h-24",
    text: "text-[32px]",
    badge: "w-7 h-7 -bottom-1 -right-1",
    check: "w-7 h-7 -top-1 -right-1",
  },
};

const RING_COLOR: Record<AvatarRole, string> = {
  beneficiary: "border-beneficiary-500",
  volunteer: "border-success-500",
};

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return (parts[0]?.[0] ?? "?").toUpperCase();
  return `${parts[0]?.[0] ?? ""}${parts[parts.length - 1]?.[0] ?? ""}`.toUpperCase();
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function Avatar({
  imageUrl,
  name,
  role,
  verified = false,
  size = "md",
  className = "",
}: AvatarProps) {
  const { darkMode } = useAccessibilityContext();
  const sizeTokens = SIZE_MAP[size];
  const initials = getInitials(name);

  const ringClass = role ? `border-2 ${RING_COLOR[role]}` : "";
  const bgClass = darkMode ? "bg-neutral-700" : "bg-neutral-200";

  const accessibilityParts: string[] = [name];
  if (role === "beneficiary") accessibilityParts.push("beneficiaire");
  if (role === "volunteer") accessibilityParts.push("benevole");
  if (verified) accessibilityParts.push("verifie");

  return (
    <View
      className={`relative ${className}`}
      accessibilityRole="image"
      accessibilityLabel={accessibilityParts.join(", ")}
    >
      {/* Avatar circle */}
      <View
        className={`${sizeTokens.container} rounded-full overflow-hidden items-center justify-center ${ringClass} ${bgClass}`}
      >
        {imageUrl ? (
          <Image
            source={{ uri: imageUrl }}
            className="w-full h-full"
            resizeMode="cover"
            accessibilityElementsHidden
          />
        ) : (
          <Text
            variant="label"
            className={`${sizeTokens.text} ${darkMode ? "text-neutral-200" : "text-neutral-600"}`}
            accessibilityElementsHidden
          >
            {initials}
          </Text>
        )}
      </View>

      {/* Role badge dot */}
      {role && (
        <View
          className={`absolute ${sizeTokens.badge} rounded-full ${
            role === "beneficiary" ? "bg-beneficiary-500" : "bg-success-500"
          } border-2 ${darkMode ? "border-surface-dark" : "border-surface-white"}`}
          accessibilityElementsHidden
        />
      )}

      {/* Verified checkmark */}
      {verified && (
        <View
          className={`absolute ${sizeTokens.check} rounded-full bg-success-500 items-center justify-center border-2 ${
            darkMode ? "border-surface-dark" : "border-surface-white"
          }`}
          accessibilityElementsHidden
        >
          <Text variant="caption" className="text-white text-[8px]">
            {"\u2713"}
          </Text>
        </View>
      )}
    </View>
  );
}
