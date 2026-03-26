import React, { useState, useEffect, useCallback, useRef } from "react";
import {
  View,
  Pressable,
  TextInput,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  AccessibilityInfo,
  Alert,
} from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import * as Haptics from "expo-haptics";
import { Audio } from "expo-av";
import { Text } from "@voir-ensemble/ui/Text";
import { useAccessibilityContext } from "@voir-ensemble/ui/AccessibilityProvider";
import { subscribeToMissionMessages } from "@voir-ensemble/shared";
import type { MessagesRow } from "@voir-ensemble/shared";
import { useAuth } from "../_layout";
import AppointmentCard from "../../components/AppointmentCard";

// ---------------------------------------------------------------------------
// Chat screen -- text + voice messages
// ---------------------------------------------------------------------------

export default function ChatScreen() {
  const { id: missionId } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { supabase, user } = useAuth();
  const { darkMode } = useAccessibilityContext();

  const [messages, setMessages] = useState<MessagesRow[]>([]);
  const [inputText, setInputText] = useState("");
  const [isRecording, setIsRecording] = useState(false);
  const [recording, setRecording] = useState<Audio.Recording | null>(null);
  const [isSending, setIsSending] = useState(false);
  const [otherUserName, setOtherUserName] = useState("Chat");
  const [playingMessageId, setPlayingMessageId] = useState<string | null>(null);
  const [sound, setSound] = useState<Audio.Sound | null>(null);

  const flatListRef = useRef<FlatList>(null);

  // Fetch messages and other user name
  useEffect(() => {
    if (!missionId || !user) return;

    async function fetchData() {
      // Fetch messages
      const { data: msgs } = await supabase
        .from("messages")
        .select("*")
        .eq("mission_id", missionId)
        .order("sent_at", { ascending: true });

      if (msgs) setMessages(msgs);

      // Mark as read
      await supabase
        .from("messages")
        .update({ read_at: new Date().toISOString() })
        .eq("mission_id", missionId)
        .neq("sender_id", user!.id)
        .is("read_at", null);

      // Get other user name
      const { data: mission } = await supabase
        .from("missions")
        .select("requester_id, volunteer_id")
        .eq("id", missionId)
        .single();

      if (mission) {
        const otherUserId =
          mission.requester_id === user!.id
            ? mission.volunteer_id
            : mission.requester_id;

        if (otherUserId) {
          const { data: profile } = await supabase
            .from("profiles")
            .select("display_name")
            .eq("user_id", otherUserId)
            .single();

          setOtherUserName(profile?.display_name ?? "Utilisateur");
        }
      }
    }

    fetchData();
  }, [missionId, supabase, user]);

  // Real-time messages subscription
  useEffect(() => {
    if (!missionId || !supabase) return;

    const subscription = subscribeToMissionMessages(
      supabase,
      missionId,
      (newMessage) => {
        setMessages((prev) => [...prev, newMessage]);

        // Mark as read immediately if from other user
        if (newMessage.sender_id !== user?.id) {
          supabase
            .from("messages")
            .update({ read_at: new Date().toISOString() })
            .eq("id", newMessage.id);

          AccessibilityInfo.announceForAccessibility(
            newMessage.content
              ? `Nouveau message: ${newMessage.content}`
              : "Nouveau message vocal recu.",
          );
        }
      },
    );

    return () => {
      subscription.unsubscribe();
    };
  }, [missionId, supabase, user]);

  // Cleanup audio
  useEffect(() => {
    return () => {
      sound?.unloadAsync();
    };
  }, [sound]);

  // -- Send text message
  const handleSendText = useCallback(async () => {
    if (!inputText.trim() || !user || !missionId) return;

    setIsSending(true);
    try {
      const { error } = await supabase.from("messages").insert({
        mission_id: missionId,
        sender_id: user.id,
        content: inputText.trim(),
      });

      if (error) {
        Alert.alert("Erreur", "Impossible d'envoyer le message.");
        return;
      }

      setInputText("");
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } catch {
      Alert.alert("Erreur", "Veuillez reessayer.");
    } finally {
      setIsSending(false);
    }
  }, [inputText, user, missionId, supabase]);

  // -- Voice recording
  const startVoiceRecording = useCallback(async () => {
    try {
      const permission = await Audio.requestPermissionsAsync();
      if (!permission.granted) {
        Alert.alert("Permission requise", "Autorisez le microphone.");
        return;
      }

      await Audio.setAudioModeAsync({ allowsRecordingIOS: true, playsInSilentModeIOS: true });
      const { recording: newRecording } = await Audio.Recording.createAsync(
        Audio.RecordingOptionsPresets.HIGH_QUALITY,
      );
      setRecording(newRecording);
      setIsRecording(true);
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
      AccessibilityInfo.announceForAccessibility("Enregistrement du message vocal.");
    } catch {
      Alert.alert("Erreur", "Impossible de demarrer l'enregistrement.");
    }
  }, []);

  const stopAndSendVoice = useCallback(async () => {
    if (!recording || !user || !missionId) return;

    try {
      await recording.stopAndUnloadAsync();
      const uri = recording.getURI();
      setRecording(null);
      setIsRecording(false);

      if (!uri) return;

      setIsSending(true);

      // Upload voice file
      const fileName = `${missionId}/${user.id}_${Date.now()}.m4a`;
      const response = await fetch(uri);
      const blob = await response.blob();
      const { error: uploadError } = await supabase.storage
        .from("messages")
        .upload(fileName, blob, { contentType: "audio/m4a" });

      if (uploadError) {
        Alert.alert("Erreur", "Impossible d'envoyer le message vocal.");
        return;
      }

      const { data: urlData } = supabase.storage
        .from("messages")
        .getPublicUrl(fileName);

      await supabase.from("messages").insert({
        mission_id: missionId,
        sender_id: user.id,
        voice_url: urlData.publicUrl,
      });

      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      AccessibilityInfo.announceForAccessibility("Message vocal envoye.");
    } catch {
      Alert.alert("Erreur", "Veuillez reessayer.");
    } finally {
      setIsSending(false);
    }
  }, [recording, user, missionId, supabase]);

  // -- Play voice message
  const handlePlayVoice = useCallback(
    async (messageId: string, voiceUrl: string) => {
      try {
        if (playingMessageId === messageId && sound) {
          await sound.stopAsync();
          setPlayingMessageId(null);
          return;
        }

        await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        const { sound: newSound } = await Audio.Sound.createAsync(
          { uri: voiceUrl },
          { shouldPlay: true },
        );
        setSound(newSound);
        setPlayingMessageId(messageId);

        newSound.setOnPlaybackStatusUpdate((status) => {
          if (status.isLoaded && status.didJustFinish) {
            setPlayingMessageId(null);
          }
        });
      } catch {
        Alert.alert("Erreur", "Impossible de lire le message vocal.");
      }
    },
    [playingMessageId, sound],
  );

  // -- Propose appointment
  const handleProposeAppointment = useCallback(() => {
    if (!missionId) return;
    Alert.alert(
      "Proposer un rendez-vous",
      "Cette fonctionnalite enverra une proposition de rendez-vous dans la conversation.",
      [
        { text: "Annuler", style: "cancel" },
        {
          text: "Proposer",
          onPress: async () => {
            if (!user) return;
            await supabase.from("messages").insert({
              mission_id: missionId,
              sender_id: user.id,
              content: "[APPOINTMENT_PROPOSAL]",
              is_system: true,
            });
            AccessibilityInfo.announceForAccessibility(
              "Proposition de rendez-vous envoyee.",
            );
          },
        },
      ],
    );
  }, [missionId, user, supabase]);

  const bgColor = darkMode ? "bg-surface-dark" : "bg-surface-cream";
  const cardBg = darkMode ? "bg-surface-dark-card" : "bg-white";
  const borderColor = darkMode ? "border-neutral-700" : "border-neutral-200";
  const inputBg = darkMode ? "bg-neutral-800" : "bg-neutral-50";
  const inputTextColor = darkMode ? "text-neutral-100" : "text-neutral-900";

  const renderMessage = useCallback(
    ({ item }: { item: MessagesRow }) => {
      const isOwnMessage = item.sender_id === user?.id;
      const isAppointment = item.content === "[APPOINTMENT_PROPOSAL]";

      if (isAppointment) {
        return (
          <View className="px-4 py-2">
            <AppointmentCard
              missionId={missionId ?? ""}
              onConfirm={() => {}}
              onDecline={() => {}}
            />
          </View>
        );
      }

      return (
        <View
          className={`px-4 py-1 ${isOwnMessage ? "items-end" : "items-start"}`}
          accessible
          accessibilityLabel={`${isOwnMessage ? "Vous" : otherUserName}: ${item.content ?? "Message vocal"}`}
        >
          <View
            className={`max-w-[80%] rounded-card px-4 py-3 ${
              isOwnMessage
                ? "bg-beneficiary-500"
                : cardBg
            } ${!isOwnMessage ? `border ${borderColor}` : ""}`}
          >
            {item.content && (
              <Text
                variant="body"
                className={isOwnMessage ? "text-white" : ""}
              >
                {item.content}
              </Text>
            )}
            {item.voice_url && (
              <Pressable
                className="flex-row items-center"
                onPress={() => handlePlayVoice(item.id, item.voice_url!)}
                accessibilityRole="button"
                accessibilityLabel={
                  playingMessageId === item.id
                    ? "Arreter le message vocal"
                    : "Ecouter le message vocal"
                }
              >
                <View
                  className={`w-8 h-8 rounded-full items-center justify-center mr-2 ${
                    isOwnMessage ? "bg-white/20" : "bg-beneficiary-100"
                  }`}
                >
                  <Text
                    variant="caption"
                    className={isOwnMessage ? "text-white" : "text-beneficiary-600"}
                  >
                    {playingMessageId === item.id ? "■" : "▶"}
                  </Text>
                </View>
                <Text
                  variant="body-sm"
                  className={isOwnMessage ? "text-white/80" : "text-neutral-500"}
                >
                  {playingMessageId === item.id ? "Lecture..." : "Message vocal"}
                </Text>
              </Pressable>
            )}
            <Text
              variant="caption"
              className={`mt-1 ${isOwnMessage ? "text-white/60" : "text-neutral-400"}`}
            >
              {new Date(item.sent_at).toLocaleTimeString("fr-FR", {
                hour: "2-digit",
                minute: "2-digit",
              })}
            </Text>
          </View>
        </View>
      );
    },
    [user, otherUserName, playingMessageId, handlePlayVoice, darkMode, cardBg, borderColor, missionId],
  );

  return (
    <SafeAreaView className={`flex-1 ${bgColor}`}>
      {/* Header */}
      <View
        className={`px-4 py-3 flex-row items-center border-b ${borderColor}`}
      >
        <Pressable
          className="min-w-touch min-h-touch items-start justify-center mr-2"
          onPress={() => router.back()}
          accessibilityRole="button"
          accessibilityLabel="Retour"
        >
          <Text variant="label" className="text-beneficiary-500">
            ←
          </Text>
        </Pressable>
        <Text
          variant="subheading"
          className="flex-1"
          accessibilityRole="header"
        >
          {otherUserName}
        </Text>
        <Pressable
          className="min-w-touch min-h-touch items-end justify-center"
          onPress={() => router.push(`/mission/${missionId}`)}
          accessibilityRole="button"
          accessibilityLabel="Voir les details de la mission"
        >
          <Text variant="caption" className="text-beneficiary-500">
            Mission
          </Text>
        </Pressable>
      </View>

      {/* Appointment proposal button */}
      <View className={`px-4 py-2 border-b ${borderColor}`}>
        <Pressable
          className="min-h-touch rounded-button items-center justify-center border border-beneficiary-500"
          onPress={handleProposeAppointment}
          accessibilityRole="button"
          accessibilityLabel="Proposer un rendez-vous"
        >
          <Text variant="label" className="text-beneficiary-500">
            Proposer un rendez-vous
          </Text>
        </Pressable>
      </View>

      {/* Messages */}
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        className="flex-1"
        keyboardVerticalOffset={0}
      >
        <FlatList
          ref={flatListRef}
          data={messages}
          keyExtractor={(item) => item.id}
          renderItem={renderMessage}
          contentContainerClassName="py-4"
          onContentSizeChange={() =>
            flatListRef.current?.scrollToEnd({ animated: true })
          }
          ListEmptyComponent={
            <View className="flex-1 items-center justify-center py-12">
              <Text variant="body" className="text-neutral-500 text-center">
                Aucun message. Commencez la conversation !
              </Text>
            </View>
          }
        />

        {/* Input bar */}
        <View
          className={`px-4 py-3 flex-row items-end border-t ${borderColor} ${cardBg}`}
        >
          {/* Voice button */}
          <Pressable
            className={`min-w-touch min-h-touch rounded-full items-center justify-center mr-2 ${
              isRecording ? "bg-danger-500" : "bg-beneficiary-100"
            }`}
            onPress={isRecording ? stopAndSendVoice : startVoiceRecording}
            disabled={isSending}
            accessibilityRole="button"
            accessibilityLabel={
              isRecording
                ? "Arreter et envoyer le message vocal"
                : "Enregistrer un message vocal"
            }
            accessibilityState={{ busy: isRecording }}
          >
            <Text
              variant="label"
              className={isRecording ? "text-white" : "text-beneficiary-600"}
            >
              {isRecording ? "■" : "🎤"}
            </Text>
          </Pressable>

          {/* Text input */}
          <TextInput
            className={`flex-1 min-h-touch max-h-[120px] px-4 py-2 rounded-input ${inputBg} ${inputTextColor} text-body`}
            value={inputText}
            onChangeText={setInputText}
            placeholder="Ecrivez un message..."
            placeholderTextColor="#A3A3A3"
            multiline
            maxLength={2000}
            returnKeyType="send"
            onSubmitEditing={handleSendText}
            accessibilityLabel="Message"
            accessibilityHint="Ecrivez votre message et appuyez sur envoyer"
            editable={!isRecording && !isSending}
          />

          {/* Send button */}
          <Pressable
            className={`min-w-touch min-h-touch rounded-full items-center justify-center ml-2 ${
              inputText.trim() && !isSending
                ? "bg-beneficiary-500"
                : "bg-neutral-300"
            }`}
            onPress={handleSendText}
            disabled={!inputText.trim() || isSending}
            accessibilityRole="button"
            accessibilityLabel="Envoyer le message"
            accessibilityState={{
              disabled: !inputText.trim() || isSending,
            }}
          >
            <Text variant="label" className="text-white">
              →
            </Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
