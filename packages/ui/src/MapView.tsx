import React, { useCallback, useRef } from "react";
import { View } from "react-native";
import RNMapView, {
  type Region,
  UrlTile,
  type MapPressEvent,
} from "react-native-maps";
import { MapPin, type MapPinData } from "./MapPin";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface MapViewProps {
  /** Array of pins to display on the map. */
  pins?: MapPinData[];
  /** Called when a pin is pressed. */
  onPinPress?: (pin: MapPinData) => void;
  /** Map region (latitude, longitude, deltas). */
  region?: Region;
  /** Called when region changes (user pan/zoom). */
  onRegionChange?: (region: Region) => void;
  /** Called when user taps on the map (not a pin). */
  onMapPress?: (event: MapPressEvent) => void;
  /** Whether to show user location dot. Defaults to true. */
  showUserLocation?: boolean;
  /** NativeWind className for the container. */
  className?: string;
}

// ---------------------------------------------------------------------------
// Default region (Paris centre)
// ---------------------------------------------------------------------------

const DEFAULT_REGION: Region = {
  latitude: 48.8566,
  longitude: 2.3522,
  latitudeDelta: 0.05,
  longitudeDelta: 0.05,
};

// ---------------------------------------------------------------------------
// DU Maps tile URL
// ---------------------------------------------------------------------------

const DU_MAPS_TILE_URL =
  process.env.EXPO_PUBLIC_DU_MAPS_URL ??
  "https://maps.v2.volcanly.me/tiles/{z}/{x}/{y}.png";

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function MapView({
  pins = [],
  onPinPress,
  region,
  onRegionChange,
  onMapPress,
  showUserLocation = true,
  className = "",
}: MapViewProps) {
  const mapRef = useRef<RNMapView>(null);

  const handleRegionChangeComplete = useCallback(
    (newRegion: Region) => {
      onRegionChange?.(newRegion);
    },
    [onRegionChange],
  );

  return (
    <View
      className={`flex-1 ${className}`}
      accessibilityRole="image"
      accessibilityLabel={`Carte avec ${pins.length} point${pins.length !== 1 ? "s" : ""}`}
      accessibilityHint="Glissez pour deplacer, pincez pour zoomer"
    >
      <RNMapView
        ref={mapRef}
        className="flex-1"
        initialRegion={region ?? DEFAULT_REGION}
        region={region}
        onRegionChangeComplete={handleRegionChangeComplete}
        onPress={onMapPress}
        showsUserLocation={showUserLocation}
        showsMyLocationButton
        showsCompass
        accessibilityElementsHidden={false}
        mapType="none"
      >
        {/* DU Maps custom tile layer */}
        <UrlTile
          urlTemplate={DU_MAPS_TILE_URL}
          maximumZ={19}
          flipY={false}
          tileSize={256}
        />

        {/* Pins */}
        {pins.map((pin) => (
          <MapPin
            key={pin.id}
            data={pin}
            onPress={onPinPress ? () => onPinPress(pin) : undefined}
          />
        ))}
      </RNMapView>
    </View>
  );
}
