import React from "react";
import { Pressable, View, Image } from "react-native";
import { Marker } from "react-native-maps";
import { Text } from "./Text";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type PinRole = "volunteer" | "beneficiary";

export interface MapPinData {
  /** Unique identifier for the pin. */
  id: string;
  /** Latitude. */
  latitude: number;
  /** Longitude. */
  longitude: number;
  /** User display name. */
  name: string;
  /** User role determines pin colour. */
  role: PinRole;
  /** Optional avatar image URL. */
  imageUrl?: string | null;
  /** Whether user is verified. */
  verified?: boolean;
}

export interface MapPinProps {
  /** Pin data. */
  data: MapPinData;
  /** Called when the pin is pressed. */
  onPress?: () => void;
}

// ---------------------------------------------------------------------------
// Colour mapping
// ---------------------------------------------------------------------------

const PIN_COLORS: Record<PinRole, { bg: string; border: string }> = {
  volunteer: { bg: "bg-success-500", border: "border-success-600" },
  beneficiary: { bg: "bg-volunteer-500", border: "border-volunteer-600" },
};

// ---------------------------------------------------------------------------
// Helper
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

export function MapPin({ data, onPress }: MapPinProps) {
  const { name, role, imageUrl, verified } = data;
  const colors = PIN_COLORS[role];
  const roleLabel = role === "volunteer" ? "Benevole" : "Beneficiaire";

  return (
    <Marker
      coordinate={{ latitude: data.latitude, longitude: data.longitude }}
      onPress={onPress}
      tracksViewChanges={false}
      accessibilityLabel={`${roleLabel}: ${name}${verified ? ", verifie" : ""}`}
      accessibilityRole="button"
      accessibilityHint="Appuyez pour voir le profil"
    >
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={`${roleLabel}: ${name}`}
        className="items-center"
      >
        {/* Pin body */}
        <View className={`w-11 h-11 rounded-full ${colors.bg} border-2 ${colors.border} items-center justify-center overflow-hidden shadow-card`}>
          {imageUrl ? (
            <Image
              source={{ uri: imageUrl }}
              className="w-full h-full"
              resizeMode="cover"
              accessibilityElementsHidden
            />
          ) : (
            <Text variant="caption" className="text-white font-bold">
              {getInitials(name)}
            </Text>
          )}
        </View>

        {/* Pin arrow */}
        <View
          className={`w-3 h-3 ${colors.bg} rotate-45 -mt-1.5`}
          accessibilityElementsHidden
        />

        {/* Verified badge */}
        {verified && (
          <View
            className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-success-500 items-center justify-center border border-white"
            accessibilityElementsHidden
          >
            <Text variant="caption" className="text-white text-[8px]">
              {"\u2713"}
            </Text>
          </View>
        )}
      </Pressable>
    </Marker>
  );
}
