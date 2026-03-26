import { useCallback, useEffect, useRef, useState } from "react";
import {
  type MessagesRow,
  subscribeToMissionMessages,
} from "@voir-ensemble/shared";
import { useSupabaseClient } from "./useAuth";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface UseChatReturn {
  /** Messages for the current mission, newest last. */
  messages: MessagesRow[];
  /** Loading indicator. */
  isLoading: boolean;
  /** Error message. */
  error: string | null;

  /** Send a text message. */
  sendMessage: (content: string) => Promise<boolean>;
  /** Send a voice message (upload file, then insert message with voice_url). */
  sendVoiceMessage: (localUri: string) => Promise<boolean>;
  /** Refresh messages from the server. */
  refreshMessages: () => Promise<void>;
}

// ---------------------------------------------------------------------------
// Hook
// ---------------------------------------------------------------------------

export function useChat(missionId: string): UseChatReturn {
  const client = useSupabaseClient();
  const [messages, setMessages] = useState<MessagesRow[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const mountedRef = useRef(true);
  const subscriptionRef = useRef<ReturnType<
    typeof subscribeToMissionMessages
  > | null>(null);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  // -- Fetch messages -------------------------------------------------------

  const refreshMessages = useCallback(async () => {
    setError(null);
    setIsLoading(true);

    try {
      const { data, error: fetchError } = await client
        .from("messages")
        .select("*")
        .eq("mission_id", missionId)
        .order("sent_at", { ascending: true });

      if (fetchError) {
        setError(fetchError.message);
        return;
      }

      if (mountedRef.current) {
        setMessages(data ?? []);
      }
    } catch (e) {
      if (mountedRef.current) {
        setError(e instanceof Error ? e.message : "Erreur inconnue");
      }
    } finally {
      if (mountedRef.current) setIsLoading(false);
    }
  }, [client, missionId]);

  // -- Setup real-time subscription and initial fetch -----------------------

  useEffect(() => {
    // Initial fetch
    refreshMessages();

    // Subscribe to new messages
    subscriptionRef.current?.unsubscribe();
    subscriptionRef.current = subscribeToMissionMessages(
      client,
      missionId,
      (newMessage) => {
        if (mountedRef.current) {
          setMessages((prev) => {
            // Avoid duplicates
            if (prev.some((m) => m.id === newMessage.id)) return prev;
            return [...prev, newMessage];
          });
        }
      },
    );

    return () => {
      subscriptionRef.current?.unsubscribe();
      subscriptionRef.current = null;
    };
  }, [client, missionId, refreshMessages]);

  // -- Send text message ----------------------------------------------------

  const sendMessage = useCallback(
    async (content: string): Promise<boolean> => {
      setError(null);

      const trimmed = content.trim();
      if (!trimmed) {
        setError("Le message ne peut pas etre vide");
        return false;
      }

      try {
        const {
          data: { user },
        } = await client.auth.getUser();

        if (!user) {
          setError("Vous devez etre connecte pour envoyer un message");
          return false;
        }

        const { data, error: insertError } = await client
          .from("messages")
          .insert({
            mission_id: missionId,
            sender_id: user.id,
            content: trimmed,
          })
          .select()
          .single();

        if (insertError) {
          setError(insertError.message);
          return false;
        }

        // Optimistic: add to list if not already there via realtime
        if (data && mountedRef.current) {
          setMessages((prev) => {
            if (prev.some((m) => m.id === data.id)) return prev;
            return [...prev, data];
          });
        }

        return true;
      } catch (e) {
        setError(e instanceof Error ? e.message : "Erreur inconnue");
        return false;
      }
    },
    [client, missionId],
  );

  // -- Send voice message ---------------------------------------------------

  const sendVoiceMessage = useCallback(
    async (localUri: string): Promise<boolean> => {
      setError(null);

      try {
        const {
          data: { user },
        } = await client.auth.getUser();

        if (!user) {
          setError("Vous devez etre connecte pour envoyer un message");
          return false;
        }

        // Generate unique file name
        const timestamp = Date.now();
        const filePath = `chat/${missionId}/${user.id}_${timestamp}.m4a`;

        // Read the file and upload to Supabase Storage
        const response = await fetch(localUri);
        const blob = await response.blob();

        const { error: uploadError } = await client.storage
          .from("voice-messages")
          .upload(filePath, blob, {
            contentType: "audio/m4a",
            upsert: false,
          });

        if (uploadError) {
          setError(uploadError.message);
          return false;
        }

        // Get public URL
        const {
          data: { publicUrl },
        } = client.storage.from("voice-messages").getPublicUrl(filePath);

        // Insert message with voice_url
        const { data, error: insertError } = await client
          .from("messages")
          .insert({
            mission_id: missionId,
            sender_id: user.id,
            voice_url: publicUrl,
          })
          .select()
          .single();

        if (insertError) {
          setError(insertError.message);
          return false;
        }

        // Optimistic update
        if (data && mountedRef.current) {
          setMessages((prev) => {
            if (prev.some((m) => m.id === data.id)) return prev;
            return [...prev, data];
          });
        }

        return true;
      } catch (e) {
        setError(e instanceof Error ? e.message : "Erreur inconnue");
        return false;
      }
    },
    [client, missionId],
  );

  return {
    messages,
    isLoading,
    error,
    sendMessage,
    sendVoiceMessage,
    refreshMessages,
  };
}
