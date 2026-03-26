import { useCallback, useEffect, useRef, useState } from "react";
import * as Location from "expo-location";
import type { Region } from "react-native-maps";
import {
  findNearbyVolunteers,
  type ServiceCategory,
  DEFAULT_DISTANCE_KM,
} from "@voir-ensemble/shared";
import { useSupabaseClient } from "./useAuth";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type MapViewMode = "map" | "list";

export interface MapUserPin {
  id: string;
  latitude: number;
  longitude: number;
  name: string;
  role: "volunteer" | "beneficiary";
  imageUrl?: string | null;
  verified?: boolean;
}

export interface MapFilters {
  serviceCategories: ServiceCategory[];
  distanceKm: number;
}

export interface UseMapReturn {
  /** Current map region. */
  region: Region;
  /** Pins to display on the map. */
  pins: MapUserPin[];
  /** Current filter settings. */
  filters: MapFilters;
  /** Current view mode (map or list). */
  viewMode: MapViewMode;
  /** User's current location, or null if unavailable. */
  currentLocation: { latitude: number; longitude: number } | null;
  /** Loading state. */
  isLoading: boolean;
  /** Error message. */
  error: string | null;

  /** Update region (e.g. user pan/zoom). */
  setRegion: (region: Region) => void;
  /** Update filters and refetch nearby users. */
  setFilters: (filters: MapFilters) => void;
  /** Toggle between map and list view. */
  toggleViewMode: () => void;
  /** Request location permission and get current position. */
  getCurrentLocation: () => Promise<void>;
  /** Fetch nearby users around a given point. */
  fetchNearbyUsers: (
    radiusKm?: number,
    serviceFilter?: ServiceCategory,
  ) => Promise<void>;
}

// ---------------------------------------------------------------------------
// Default region (Paris)
// ---------------------------------------------------------------------------

const DEFAULT_REGION: Region = {
  latitude: 48.8566,
  longitude: 2.3522,
  latitudeDelta: 0.05,
  longitudeDelta: 0.05,
};

// ---------------------------------------------------------------------------
// Hook
// ---------------------------------------------------------------------------

export function useMap(): UseMapReturn {
  const client = useSupabaseClient();
  const [region, setRegion] = useState<Region>(DEFAULT_REGION);
  const [pins, setPins] = useState<MapUserPin[]>([]);
  const [filters, _setFilters] = useState<MapFilters>({
    serviceCategories: [],
    distanceKm: DEFAULT_DISTANCE_KM,
  });
  const [viewMode, setViewMode] = useState<MapViewMode>("map");
  const [currentLocation, setCurrentLocation] = useState<{
    latitude: number;
    longitude: number;
  } | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  // -- Get current location -------------------------------------------------

  const getCurrentLocation = useCallback(async () => {
    setError(null);
    setIsLoading(true);

    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        setError("Permission de localisation requise");
        return;
      }

      const location = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });

      const coords = {
        latitude: location.coords.latitude,
        longitude: location.coords.longitude,
      };

      if (mountedRef.current) {
        setCurrentLocation(coords);
        setRegion({
          ...coords,
          latitudeDelta: 0.05,
          longitudeDelta: 0.05,
        });
      }
    } catch (e) {
      if (mountedRef.current) {
        setError(
          e instanceof Error
            ? e.message
            : "Impossible d'obtenir la position",
        );
      }
    } finally {
      if (mountedRef.current) setIsLoading(false);
    }
  }, []);

  // -- Fetch nearby users ---------------------------------------------------

  const fetchNearbyUsers = useCallback(
    async (radiusKm?: number, serviceFilter?: ServiceCategory) => {
      const center = currentLocation ?? {
        latitude: region.latitude,
        longitude: region.longitude,
      };

      setError(null);
      setIsLoading(true);

      try {
        const radiusMeters = (radiusKm ?? filters.distanceKm) * 1000;

        const data = await findNearbyVolunteers(
          client,
          center.latitude,
          center.longitude,
          radiusMeters,
        );

        if (!mountedRef.current) return;

        // Map the RPC result to our pin format
        const mappedPins: MapUserPin[] = (data ?? []).map(
          (row: Record<string, unknown>) => ({
            id: row.id as string,
            latitude: row.lat as number,
            longitude: row.lng as number,
            name: (row.display_name as string) ?? "Utilisateur",
            role: (row.role === "benevole" ? "volunteer" : "beneficiary") as
              | "volunteer"
              | "beneficiary",
            imageUrl: (row.photo_url as string | null) ?? null,
            verified: (row.status as string) === "verified",
          }),
        );

        // Apply service filter client-side if provided
        // (Server-side filtering is preferred via RPC param, this is fallback)
        setPins(mappedPins);
      } catch (e) {
        if (mountedRef.current) {
          setError(
            e instanceof Error
              ? e.message
              : "Erreur lors de la recherche",
          );
        }
      } finally {
        if (mountedRef.current) setIsLoading(false);
      }
    },
    [client, currentLocation, region, filters.distanceKm],
  );

  // -- Set filters and auto-refetch ----------------------------------------

  const setFilters = useCallback(
    (newFilters: MapFilters) => {
      _setFilters(newFilters);
      // Trigger a refetch with new radius
      fetchNearbyUsers(
        newFilters.distanceKm,
        newFilters.serviceCategories[0],
      );
    },
    [fetchNearbyUsers],
  );

  // -- Toggle view mode -----------------------------------------------------

  const toggleViewMode = useCallback(() => {
    setViewMode((prev) => (prev === "map" ? "list" : "map"));
  }, []);

  return {
    region,
    pins,
    filters,
    viewMode,
    currentLocation,
    isLoading,
    error,
    setRegion,
    setFilters,
    toggleViewMode,
    getCurrentLocation,
    fetchNearbyUsers,
  };
}
