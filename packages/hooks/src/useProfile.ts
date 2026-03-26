import { useCallback, useState } from "react";
import {
  type ProfilesRow,
  profileSchema,
  type ProfileInput,
} from "@voir-ensemble/shared";
import { useSupabaseClient } from "./useAuth";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface UseProfileReturn {
  /** The loaded profile data, or null. */
  profile: ProfilesRow | null;
  /** Loading indicator. */
  isLoading: boolean;
  /** Error message. */
  error: string | null;

  /** Fetch a user's profile by user ID. */
  getProfile: (userId: string) => Promise<ProfilesRow | null>;
  /** Update the current user's profile. Validates with Zod. */
  updateProfile: (
    userId: string,
    input: Partial<ProfileInput>,
  ) => Promise<boolean>;
  /** Upload a profile photo to Supabase Storage and update the profile. */
  uploadPhoto: (userId: string, localUri: string) => Promise<string | null>;
  /** Upload a voice recording to Supabase Storage and update the profile. */
  uploadVoiceRecording: (
    userId: string,
    localUri: string,
  ) => Promise<string | null>;
}

// ---------------------------------------------------------------------------
// Hook
// ---------------------------------------------------------------------------

export function useProfile(): UseProfileReturn {
  const client = useSupabaseClient();
  const [profile, setProfile] = useState<ProfilesRow | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // -- Get profile ----------------------------------------------------------

  const getProfile = useCallback(
    async (userId: string): Promise<ProfilesRow | null> => {
      setError(null);
      setIsLoading(true);

      try {
        const { data, error: fetchError } = await client
          .from("profiles")
          .select("*")
          .eq("user_id", userId)
          .single();

        if (fetchError) {
          // Profile may not exist yet for new users
          if (fetchError.code === "PGRST116") {
            setProfile(null);
            return null;
          }
          setError(fetchError.message);
          return null;
        }

        setProfile(data);
        return data;
      } catch (e) {
        setError(e instanceof Error ? e.message : "Erreur inconnue");
        return null;
      } finally {
        setIsLoading(false);
      }
    },
    [client],
  );

  // -- Update profile -------------------------------------------------------

  const updateProfile = useCallback(
    async (
      userId: string,
      input: Partial<ProfileInput>,
    ): Promise<boolean> => {
      setError(null);
      setIsLoading(true);

      try {
        // Validate only provided fields by making a partial parse
        const validation = profileSchema.partial().safeParse(input);
        if (!validation.success) {
          setError(
            validation.error.errors[0]?.message ?? "Donnees invalides",
          );
          return false;
        }

        const updateData: Record<string, unknown> = {};

        const d = validation.data;
        if (d.display_name !== undefined) updateData.display_name = d.display_name;
        if (d.bio !== undefined) updateData.bio = d.bio;
        if (d.date_of_birth !== undefined) updateData.date_of_birth = d.date_of_birth;
        if (d.address !== undefined) updateData.address = d.address;
        if (d.photo_url !== undefined) updateData.photo_url = d.photo_url;
        if (d.voice_recording_url !== undefined) updateData.voice_recording_url = d.voice_recording_url;
        if (d.selected_services !== undefined) updateData.selected_services = d.selected_services;

        // Accessibility prefs sub-object
        if (
          d.vision_level !== undefined ||
          d.text_size !== undefined ||
          d.audio_assistance !== undefined ||
          d.dark_mode !== undefined
        ) {
          // Fetch existing prefs to merge
          const existing = profile?.accessibility_prefs ?? {
            vision_level: "normal",
            text_size: "normal",
            audio_assistance: false,
            dark_mode: false,
          };

          updateData.accessibility_prefs = {
            vision_level: d.vision_level ?? existing.vision_level,
            text_size: d.text_size ?? existing.text_size,
            audio_assistance: d.audio_assistance ?? existing.audio_assistance,
            dark_mode: d.dark_mode ?? existing.dark_mode,
          };
        }

        // Check if profile exists; if not, upsert
        const { data: existingProfile } = await client
          .from("profiles")
          .select("id")
          .eq("user_id", userId)
          .single();

        let result;
        if (existingProfile) {
          result = await client
            .from("profiles")
            .update(updateData)
            .eq("user_id", userId)
            .select()
            .single();
        } else {
          result = await client
            .from("profiles")
            .insert({
              user_id: userId,
              display_name: (d.display_name as string) ?? "Utilisateur",
              ...updateData,
            })
            .select()
            .single();
        }

        if (result.error) {
          setError(result.error.message);
          return false;
        }

        setProfile(result.data);
        return true;
      } catch (e) {
        setError(e instanceof Error ? e.message : "Erreur inconnue");
        return false;
      } finally {
        setIsLoading(false);
      }
    },
    [client, profile],
  );

  // -- Upload photo ---------------------------------------------------------

  const uploadPhoto = useCallback(
    async (userId: string, localUri: string): Promise<string | null> => {
      setError(null);
      setIsLoading(true);

      try {
        const timestamp = Date.now();
        const extension = localUri.split(".").pop() ?? "jpg";
        const filePath = `avatars/${userId}/${timestamp}.${extension}`;

        // Fetch the local file
        const response = await fetch(localUri);
        const blob = await response.blob();

        const { error: uploadError } = await client.storage
          .from("profiles")
          .upload(filePath, blob, {
            contentType: `image/${extension}`,
            upsert: true,
          });

        if (uploadError) {
          setError(uploadError.message);
          return null;
        }

        // Get public URL
        const {
          data: { publicUrl },
        } = client.storage.from("profiles").getPublicUrl(filePath);

        // Update profile with the new URL
        await client
          .from("profiles")
          .update({ photo_url: publicUrl })
          .eq("user_id", userId);

        // Update local state
        setProfile((prev) =>
          prev ? { ...prev, photo_url: publicUrl } : prev,
        );

        return publicUrl;
      } catch (e) {
        setError(e instanceof Error ? e.message : "Erreur inconnue");
        return null;
      } finally {
        setIsLoading(false);
      }
    },
    [client],
  );

  // -- Upload voice recording -----------------------------------------------

  const uploadVoiceRecording = useCallback(
    async (userId: string, localUri: string): Promise<string | null> => {
      setError(null);
      setIsLoading(true);

      try {
        const timestamp = Date.now();
        const filePath = `voice-recordings/${userId}/${timestamp}.m4a`;

        // Fetch the local file
        const response = await fetch(localUri);
        const blob = await response.blob();

        const { error: uploadError } = await client.storage
          .from("profiles")
          .upload(filePath, blob, {
            contentType: "audio/m4a",
            upsert: true,
          });

        if (uploadError) {
          setError(uploadError.message);
          return null;
        }

        // Get public URL
        const {
          data: { publicUrl },
        } = client.storage.from("profiles").getPublicUrl(filePath);

        // Update profile with the new URL
        await client
          .from("profiles")
          .update({ voice_recording_url: publicUrl })
          .eq("user_id", userId);

        // Update local state
        setProfile((prev) =>
          prev ? { ...prev, voice_recording_url: publicUrl } : prev,
        );

        return publicUrl;
      } catch (e) {
        setError(e instanceof Error ? e.message : "Erreur inconnue");
        return null;
      } finally {
        setIsLoading(false);
      }
    },
    [client],
  );

  return {
    profile,
    isLoading,
    error,
    getProfile,
    updateProfile,
    uploadPhoto,
    uploadVoiceRecording,
  };
}
