import React, { useState, useEffect, useCallback } from "react";
import {
  View,
  Pressable,
  FlatList,
  TextInput,
  AccessibilityInfo,
  RefreshControl,
} from "react-native";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import * as Haptics from "expo-haptics";
import { Image } from "expo-image";
import { Text } from "@voir-ensemble/ui/Text";
import { useAccessibilityContext } from "@voir-ensemble/ui/AccessibilityProvider";
import { COLORS } from "@voir-ensemble/shared";
import { useAuth } from "../../_layout";

// ---------------------------------------------------------------------------
// Conversation list
// ---------------------------------------------------------------------------

interface Conversation {
  missionId: string;
  otherUserId: string;
  otherUserName: string;
  otherUserPhoto: string | null;
  lastMessage: string | null;
  lastMessageAt: string;
  unreadCount: number;
}

export default function MessagesScreen() {
  const router = useRouter();
  const { supabase, user } = useAuth();
  const { darkMode } = useAccessibilityContext();

  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  const fetchConversations = useCallback(async () => {
    if (!user) return;

    try {
      // Fetch missions where user is either requester or volunteer
      const { data: missions } = await supabase
        .from("missions")
        .select("id, requester_id, volunteer_id")
        .or(`requester_id.eq.${user.id},volunteer_id.eq.${user.id}`)
        .in("status", ["accepted", "in_progress", "completed"]);

      if (!missions || missions.length === 0) {
        setConversations([]);
        return;
      }

      const convos: Conversation[] = [];

      for (const mission of missions) {
        const otherUserId =
          mission.requester_id === user.id
            ? mission.volunteer_id
            : mission.requester_id;

        if (!otherUserId) continue;

        // Fetch other user's profile
        const { data: otherProfile } = await supabase
          .from("profiles")
          .select("display_name, photo_url")
          .eq("user_id", otherUserId)
          .single();

        // Fetch last message
        const { data: lastMsg } = await supabase
          .from("messages")
          .select("content, voice_url, sent_at")
          .eq("mission_id", mission.id)
          .order("sent_at", { ascending: false })
          .limit(1)
          .single();

        // Count unread messages
        const { count } = await supabase
          .from("messages")
          .select("*", { count: "exact", head: true })
          .eq("mission_id", mission.id)
          .neq("sender_id", user.id)
          .is("read_at", null);

        convos.push({
          missionId: mission.id,
          otherUserId,
          otherUserName: otherProfile?.display_name ?? "Utilisateur",
          otherUserPhoto: otherProfile?.photo_url ?? null,
          lastMessage: lastMsg?.content ?? (lastMsg?.voice_url ? "Message vocal" : null),
          lastMessageAt: lastMsg?.sent_at ?? "",
          unreadCount: count ?? 0,
        });
      }

      // Sort by most recent message
      convos.sort(
        (a, b) =>
          new Date(b.lastMessageAt).getTime() -
          new Date(a.lastMessageAt).getTime(),
      );

      setConversations(convos);
    } catch {
      // Silently fail
    } finally {
      setIsLoading(false);
    }
  }, [user, supabase]);

  useEffect(() => {
    fetchConversations();
  }, [fetchConversations]);

  const handleRefresh = useCallback(async () => {
    setIsRefreshing(true);
    await fetchConversations();
    setIsRefreshing(false);
    AccessibilityInfo.announceForAccessibility("Conversations mises a jour.");
  }, [fetchConversations]);

  const filteredConversations = searchQuery
    ? conversations.filter((c) =>
        c.otherUserName.toLowerCase().includes(searchQuery.toLowerCase()),
      )
    : conversations;

  const formatTimestamp = (dateStr: string) => {
    if (!dateStr) return "";
    const date = new Date(dateStr);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffHours = diffMs / (1000 * 60 * 60);

    if (diffHours < 1) return "A l'instant";
    if (diffHours < 24) {
      return date.toLocaleTimeString("fr-FR", {
        hour: "2-digit",
        minute: "2-digit",
      });
    }
    if (diffHours < 48) return "Hier";
    return date.toLocaleDateString("fr-FR", {
      day: "numeric",
      month: "short",
    });
  };

  const bgColor = darkMode ? "bg-surface-dark" : "bg-surface-cream";
  const cardBg = darkMode ? "bg-surface-dark-card" : "bg-white";
  const inputBg = darkMode ? "bg-neutral-800" : "bg-neutral-100";
  const inputText = darkMode ? "text-neutral-100" : "text-neutral-900";
  const borderColor = darkMode ? "border-neutral-700" : "border-neutral-200";

  return (
    <SafeAreaView className={`flex-1 ${bgColor}`} edges={["top"]}>
      {/* Header */}
      <View className="px-6 pt-6 pb-3" accessible accessibilityRole="header">
        <Text variant="heading">Messages</Text>
      </View>

      {/* Search bar */}
      <View className="px-6 mb-4">
        <TextInput
          className={`min-h-touch px-4 rounded-input ${inputBg} ${inputText} text-body`}
          value={searchQuery}
          onChangeText={setSearchQuery}
          placeholder="Rechercher une conversation..."
          placeholderTextColor="#A3A3A3"
          autoCapitalize="none"
          accessibilityLabel="Rechercher dans les conversations"
          accessibilityHint="Filtrer par nom de contact"
        />
      </View>

      {/* Conversation list */}
      <FlatList
        data={filteredConversations}
        keyExtractor={(item) => item.missionId}
        contentContainerClassName="px-6 gap-1"
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={handleRefresh}
            tintColor={COLORS.beneficiary[500]}
          />
        }
        ListEmptyComponent={
          <View className="items-center py-12">
            <Text variant="body" className="text-neutral-500 text-center">
              {isLoading
                ? "Chargement des conversations..."
                : searchQuery
                  ? "Aucune conversation trouvee."
                  : "Aucune conversation. Commencez par accepter ou creer une mission !"}
            </Text>
          </View>
        }
        renderItem={({ item }) => (
          <Pressable
            className={`${cardBg} rounded-card p-4 flex-row items-center border ${borderColor}`}
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              router.push(`/chat/${item.missionId}`);
            }}
            accessibilityRole="button"
            accessibilityLabel={`Conversation avec ${item.otherUserName}. ${
              item.lastMessage ?? "Pas de message"
            }. ${item.unreadCount > 0 ? `${item.unreadCount} message${item.unreadCount > 1 ? "s" : ""} non lu${item.unreadCount > 1 ? "s" : ""}` : ""}`}
          >
            {/* Avatar */}
            {item.otherUserPhoto ? (
              <Image
                source={{ uri: item.otherUserPhoto }}
                style={{ width: 48, height: 48, borderRadius: 24 }}
                contentFit="cover"
                accessibilityElementsHidden
              />
            ) : (
              <View
                className={`w-12 h-12 rounded-full items-center justify-center ${
                  darkMode ? "bg-neutral-700" : "bg-neutral-200"
                }`}
              >
                <Text variant="label">
                  {item.otherUserName.charAt(0).toUpperCase()}
                </Text>
              </View>
            )}

            {/* Content */}
            <View className="flex-1 ml-3">
              <View className="flex-row items-center justify-between mb-1">
                <Text
                  variant="label"
                  className={item.unreadCount > 0 ? "" : ""}
                  numberOfLines={1}
                >
                  {item.otherUserName}
                </Text>
                <Text variant="caption" className="text-neutral-400 ml-2">
                  {formatTimestamp(item.lastMessageAt)}
                </Text>
              </View>
              <View className="flex-row items-center">
                <Text
                  variant="body-sm"
                  className={`flex-1 ${
                    item.unreadCount > 0 ? "" : "text-neutral-500"
                  }`}
                  numberOfLines={1}
                >
                  {item.lastMessage ?? "Pas encore de message"}
                </Text>
                {item.unreadCount > 0 && (
                  <View className="bg-beneficiary-500 rounded-full w-6 h-6 items-center justify-center ml-2">
                    <Text variant="caption" className="text-white font-bold">
                      {item.unreadCount > 99 ? "99+" : item.unreadCount}
                    </Text>
                  </View>
                )}
              </View>
            </View>
          </Pressable>
        )}
      />
    </SafeAreaView>
  );
}
