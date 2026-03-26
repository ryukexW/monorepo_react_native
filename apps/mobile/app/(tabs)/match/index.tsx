import React, { useState, useCallback, useEffect, useRef } from "react";
import {
  View,
  Pressable,
  ScrollView,
  Switch,
  AccessibilityInfo,
  FlatList,
  Dimensions,
} from "react-native";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import * as Location from "expo-location";
import * as Haptics from "expo-haptics";
import MapView, { Marker, type Region } from "react-native-maps";
import { Text } from "@voir-ensemble/ui/Text";
import { useAccessibilityContext } from "@voir-ensemble/ui/AccessibilityProvider";
import {
  COLORS,
  SERVICE_CATEGORIES,
  DISTANCE_OPTIONS,
  DEFAULT_DISTANCE_KM,
  type ServiceCategoryInfo,
} from "@voir-ensemble/shared";
import type { MissionsRow, UsersRow } from "@voir-ensemble/shared";
import { useAuth } from "../../_layout";
import MissionCard from "../../../components/MissionCard";
import UrgentBadge from "../../../components/UrgentBadge";

// ---------------------------------------------------------------------------
// Match / Map home screen
// ---------------------------------------------------------------------------

type ViewMode = "map" | "list";

interface NearbyUser {
  id: string;
  display_name: string;
  role: string;
  lat: number;
  lng: number;
  photo_url: string | null;
}

export default function MatchScreen() {
  const router = useRouter();
  const { supabase, user } = useAuth();
  const { darkMode } = useAccessibilityContext();

  const isBeneficiary = user?.role === "malvoyant";
  const isVolunteer = user?.role === "benevole";

  const [viewMode, setViewMode] = useState<ViewMode>("map");
  const [isActive, setIsActive] = useState(true);
  const [showFilters, setShowFilters] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [distanceKm, setDistanceKm] = useState(DEFAULT_DISTANCE_KM);
  const [nearbyUsers, setNearbyUsers] = useState<NearbyUser[]>([]);
  const [urgentMissions, setUrgentMissions] = useState<MissionsRow[]>([]);
  const [location, setLocation] = useState<{ lat: number; lng: number } | null>(null);

  const mapRef = useRef<MapView>(null);

  // Request location and fetch nearby data
  useEffect(() => {
    (async () => {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        AccessibilityInfo.announceForAccessibility(
          "Acces a la localisation refuse. Certaines fonctionnalites sont limitees.",
        );
        return;
      }
      const loc = await Location.getCurrentPositionAsync({});
      setLocation({ lat: loc.coords.latitude, lng: loc.coords.longitude });
    })();
  }, []);

  // Fetch nearby volunteers/beneficiaries and urgent missions
  useEffect(() => {
    if (!location || !user) return;

    async function fetchNearby() {
      try {
        const { data } = await supabase.rpc("find_nearby_volunteers", {
          user_lat: location!.lat,
          user_lng: location!.lng,
          radius_meters: distanceKm * 1000,
        });
        if (data) {
          setNearbyUsers(data as unknown as NearbyUser[]);
        }
      } catch {
        // Silently fail - will show empty state
      }
    }

    async function fetchUrgent() {
      try {
        const { data } = await supabase
          .from("missions")
          .select("*")
          .eq("is_urgent", true)
          .eq("status", "pending")
          .order("created_at", { ascending: false })
          .limit(5);
        if (data) {
          setUrgentMissions(data);
        }
      } catch {
        // Silently fail
      }
    }

    fetchNearby();
    if (isVolunteer) fetchUrgent();
  }, [location, distanceKm, user, supabase, isVolunteer]);

  // Toggle active status (volunteer)
  const handleToggleActive = useCallback(async () => {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    const next = !isActive;
    setIsActive(next);
    AccessibilityInfo.announceForAccessibility(
      next ? "Vous etes maintenant actif" : "Vous etes maintenant inactif",
    );

    if (user) {
      await supabase
        .from("availability")
        .update({ is_active: next })
        .eq("user_id", user.id);
    }
  }, [isActive, user, supabase]);

  const handleRequestHelp = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    router.push("/help-request/create");
  }, [router]);

  const toggleViewMode = useCallback(async () => {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const next = viewMode === "map" ? "list" : "map";
    setViewMode(next);
    AccessibilityInfo.announceForAccessibility(
      next === "map" ? "Vue carte" : "Vue liste",
    );
  }, [viewMode]);

  const handleMarkerPress = useCallback(
    (userId: string) => {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      router.push(`/(tabs)/match/${userId}`);
    },
    [router],
  );

  const bgColor = darkMode ? "bg-surface-dark" : "bg-surface-cream";
  const cardBg = darkMode ? "bg-surface-dark-card" : "bg-white";
  const borderColor = darkMode ? "border-neutral-700" : "border-neutral-200";

  const initialRegion: Region | undefined = location
    ? {
        latitude: location.lat,
        longitude: location.lng,
        latitudeDelta: 0.05,
        longitudeDelta: 0.05,
      }
    : undefined;

  return (
    <SafeAreaView className={`flex-1 ${bgColor}`} edges={["top"]}>
      {/* Top bar */}
      <View className={`px-4 py-3 flex-row items-center justify-between border-b ${borderColor}`}>
        <Text variant="subheading" accessibilityRole="header">
          Voir Ensemble
        </Text>
        <View className="flex-row items-center gap-3">
          {/* View toggle */}
          <Pressable
            className="min-w-touch min-h-touch items-center justify-center"
            onPress={toggleViewMode}
            accessibilityRole="button"
            accessibilityLabel={`Basculer en vue ${viewMode === "map" ? "liste" : "carte"}`}
          >
            <Text variant="label" className="text-beneficiary-500">
              {viewMode === "map" ? "Liste" : "Carte"}
            </Text>
          </Pressable>

          {/* Filter button */}
          <Pressable
            className="min-w-touch min-h-touch items-center justify-center"
            onPress={() => {
              setShowFilters((p) => !p);
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            }}
            accessibilityRole="button"
            accessibilityLabel="Filtres"
            accessibilityState={{ expanded: showFilters }}
          >
            <Text variant="label" className={selectedCategory ? "text-beneficiary-500" : "text-neutral-500"}>
              Filtres
            </Text>
          </Pressable>

          {/* Notifications */}
          <Pressable
            className="min-w-touch min-h-touch items-center justify-center"
            onPress={() => router.push("/notifications")}
            accessibilityRole="button"
            accessibilityLabel="Notifications"
          >
            <Text variant="label">🔔</Text>
          </Pressable>
        </View>
      </View>

      {/* Filter panel */}
      {showFilters && (
        <View className={`${cardBg} px-4 py-4 border-b ${borderColor}`}>
          {/* Category filter */}
          <Text variant="label" className="mb-2">
            Categorie
          </Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            className="mb-3"
            contentContainerClassName="gap-2"
          >
            <Pressable
              className={`px-4 min-h-touch rounded-pill items-center justify-center ${
                !selectedCategory ? "bg-beneficiary-500" : darkMode ? "bg-neutral-800" : "bg-neutral-100"
              }`}
              onPress={() => {
                setSelectedCategory(null);
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              }}
              accessibilityRole="button"
              accessibilityLabel="Toutes les categories"
              accessibilityState={{ selected: !selectedCategory }}
            >
              <Text
                variant="label"
                className={!selectedCategory ? "text-white" : "text-neutral-500"}
              >
                Tous
              </Text>
            </Pressable>
            {SERVICE_CATEGORIES.map((cat) => (
              <Pressable
                key={cat.id}
                className={`px-4 min-h-touch rounded-pill items-center justify-center ${
                  selectedCategory === cat.id ? "bg-beneficiary-500" : darkMode ? "bg-neutral-800" : "bg-neutral-100"
                }`}
                onPress={() => {
                  setSelectedCategory(cat.id === selectedCategory ? null : cat.id);
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                }}
                accessibilityRole="button"
                accessibilityLabel={cat.label}
                accessibilityState={{ selected: selectedCategory === cat.id }}
              >
                <Text
                  variant="label"
                  className={selectedCategory === cat.id ? "text-white" : "text-neutral-500"}
                >
                  {cat.label}
                </Text>
              </Pressable>
            ))}
          </ScrollView>

          {/* Distance filter */}
          <Text variant="label" className="mb-2">
            Distance: {distanceKm} km
          </Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerClassName="gap-2"
          >
            {DISTANCE_OPTIONS.map((km) => (
              <Pressable
                key={km}
                className={`px-4 min-h-touch rounded-pill items-center justify-center ${
                  distanceKm === km ? "bg-beneficiary-500" : darkMode ? "bg-neutral-800" : "bg-neutral-100"
                }`}
                onPress={() => {
                  setDistanceKm(km);
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                }}
                accessibilityRole="button"
                accessibilityLabel={`${km} kilometres`}
                accessibilityState={{ selected: distanceKm === km }}
              >
                <Text
                  variant="label"
                  className={distanceKm === km ? "text-white" : "text-neutral-500"}
                >
                  {km} km
                </Text>
              </Pressable>
            ))}
          </ScrollView>
        </View>
      )}

      {/* Volunteer active toggle */}
      {isVolunteer && (
        <View
          className={`px-4 py-3 flex-row items-center justify-between ${cardBg} border-b ${borderColor}`}
          accessible
          accessibilityRole="switch"
          accessibilityState={{ checked: isActive }}
          accessibilityLabel={`Statut actif. ${isActive ? "Actif" : "Inactif"}`}
          accessibilityHint="Activez pour recevoir des demandes d'aide"
        >
          <View className="flex-row items-center">
            <View
              className={`w-3 h-3 rounded-full mr-2 ${isActive ? "bg-success-500" : "bg-neutral-400"}`}
            />
            <Text variant="label">
              {isActive ? "Actif" : "Inactif"}
            </Text>
          </View>
          <Switch
            value={isActive}
            onValueChange={handleToggleActive}
            trackColor={{
              false: COLORS.border,
              true: COLORS.volunteer[400],
            }}
            thumbColor={isActive ? COLORS.volunteer[500] : COLORS.white}
            accessibilityElementsHidden
          />
        </View>
      )}

      {/* Main content */}
      {viewMode === "map" ? (
        <View className="flex-1">
          {/* Map */}
          {initialRegion ? (
            <MapView
              ref={mapRef}
              style={{ flex: 1 }}
              initialRegion={initialRegion}
              showsUserLocation
              showsMyLocationButton
              accessible
              accessibilityLabel={`Carte avec ${nearbyUsers.length} utilisateurs a proximite`}
            >
              {nearbyUsers.map((nu) => (
                <Marker
                  key={nu.id}
                  coordinate={{ latitude: nu.lat, longitude: nu.lng }}
                  pinColor={
                    nu.role === "benevole"
                      ? COLORS.volunteer[500]
                      : COLORS.beneficiary[500]
                  }
                  onPress={() => handleMarkerPress(nu.id)}
                  title={nu.display_name}
                  description={
                    nu.role === "benevole" ? "Benevole" : "Beneficiaire"
                  }
                />
              ))}
            </MapView>
          ) : (
            <View className="flex-1 items-center justify-center">
              <Text variant="body" className="text-neutral-500">
                Chargement de la carte...
              </Text>
            </View>
          )}

          {/* Urgent requests overlay (volunteer) */}
          {isVolunteer && urgentMissions.length > 0 && (
            <View
              className="absolute top-2 left-4 right-4"
              accessible
              accessibilityLabel={`${urgentMissions.length} demande${urgentMissions.length > 1 ? "s" : ""} urgente${urgentMissions.length > 1 ? "s" : ""}`}
            >
              <View className={`${cardBg} rounded-card p-3 shadow-card`}>
                <Text variant="label" className="text-danger-600 mb-2">
                  Demandes urgentes
                </Text>
                {urgentMissions.slice(0, 2).map((mission) => (
                  <Pressable
                    key={mission.id}
                    className="flex-row items-center py-2"
                    onPress={() => router.push(`/mission/${mission.id}`)}
                    accessibilityRole="button"
                    accessibilityLabel={`Mission urgente: ${mission.description.substring(0, 50)}`}
                  >
                    <UrgentBadge expiresAt={mission.urgent_expires_at} />
                    <Text variant="body-sm" className="flex-1 ml-2" numberOfLines={1}>
                      {mission.description}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>
          )}

          {/* Beneficiary CTA */}
          {isBeneficiary && (
            <View className="absolute bottom-6 left-4 right-4">
              <Pressable
                className="min-h-touch-xl rounded-button items-center justify-center bg-beneficiary-500 shadow-card"
                onPress={handleRequestHelp}
                accessibilityRole="button"
                accessibilityLabel="Besoin d'un coup de main. Creer une demande d'aide."
                accessibilityHint="Ouvre le formulaire de creation de demande d'aide"
              >
                <Text variant="label" className="text-white text-lg">
                  Besoin d'un coup de main ?
                </Text>
              </Pressable>
            </View>
          )}
        </View>
      ) : (
        // List view
        <FlatList
          data={nearbyUsers}
          keyExtractor={(item) => item.id}
          contentContainerClassName="px-4 py-4 gap-3"
          ListEmptyComponent={
            <View className="items-center py-12">
              <Text variant="body" className="text-neutral-500 text-center">
                Aucun utilisateur trouve a proximite.{"\n"}Essayez d'augmenter
                la distance de recherche.
              </Text>
            </View>
          }
          renderItem={({ item }) => (
            <Pressable
              className={`${cardBg} rounded-card p-4 flex-row items-center border ${borderColor}`}
              onPress={() => router.push(`/(tabs)/match/${item.id}`)}
              accessibilityRole="button"
              accessibilityLabel={`${item.display_name}, ${item.role === "benevole" ? "benevole" : "beneficiaire"}`}
            >
              <View
                className={`w-12 h-12 rounded-full items-center justify-center mr-3 ${
                  item.role === "benevole" ? "bg-volunteer-100" : "bg-beneficiary-100"
                }`}
              >
                <Text
                  variant="label"
                  className={
                    item.role === "benevole" ? "text-volunteer-600" : "text-beneficiary-600"
                  }
                >
                  {item.display_name.charAt(0).toUpperCase()}
                </Text>
              </View>
              <View className="flex-1">
                <Text variant="label">{item.display_name}</Text>
                <Text variant="caption" className="text-neutral-500">
                  {item.role === "benevole" ? "Benevole" : "Beneficiaire"}
                </Text>
              </View>
              <Text variant="caption" className="text-neutral-400">
                →
              </Text>
            </Pressable>
          )}
        />
      )}
    </SafeAreaView>
  );
}
