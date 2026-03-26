import { useCallback, useEffect, useRef, useState } from "react";
import {
  type MissionsRow,
  type MissionStatus,
  type ServiceCategory,
  createHelpRequestSchema,
  proposeTimeSlotSchema,
  updateMissionStatusSchema,
  type CreateHelpRequestInput,
  type ProposeTimeSlotInput,
  type UpdateMissionStatusInput,
  subscribeToMission,
} from "@voir-ensemble/shared";
import { useSupabaseClient } from "./useAuth";

// ---------------------------------------------------------------------------
// Valid status transitions
// ---------------------------------------------------------------------------

const VALID_TRANSITIONS: Record<MissionStatus, MissionStatus[]> = {
  pending: ["accepted", "cancelled"],
  accepted: ["in_progress", "cancelled"],
  in_progress: ["completed", "cancelled"],
  completed: [],
  cancelled: [],
  conflict_declined: [],
};

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface MissionFilters {
  status?: MissionStatus;
  serviceCategory?: ServiceCategory;
  isUrgent?: boolean;
  requesterId?: string;
  volunteerId?: string;
}

export interface UseMissionReturn {
  /** Single mission data (when loaded by ID). */
  mission: MissionsRow | null;
  /** List of missions (when fetched with filters). */
  missions: MissionsRow[];
  /** Loading indicator. */
  isLoading: boolean;
  /** Last error message. */
  error: string | null;

  /** Create a new help request. Returns the created mission or null on error. */
  createHelpRequest: (
    input: CreateHelpRequestInput,
    requesterId: string,
  ) => Promise<MissionsRow | null>;

  /** Fetch a single mission by ID with real-time subscription. */
  getMission: (id: string) => Promise<void>;

  /** Fetch missions with optional filters. */
  getMissions: (filters?: MissionFilters) => Promise<void>;

  /** Update mission status with transition validation. */
  updateStatus: (input: UpdateMissionStatusInput) => Promise<boolean>;

  /** Volunteer proposes a time slot. */
  proposeTimeSlot: (input: ProposeTimeSlotInput) => Promise<boolean>;

  /** Accept a volunteer's proposal (beneficiary action). */
  acceptProposal: (missionId: string, volunteerId: string) => Promise<boolean>;

  /** Decline a proposal. */
  declineProposal: (missionId: string) => Promise<boolean>;

  /** Cancel a mission with reason. */
  cancelMission: (missionId: string, reason: string) => Promise<boolean>;

  /** Mark mission as completed (beneficiary only). */
  completeMission: (missionId: string) => Promise<boolean>;

  /** Fetch nearby missions using PostGIS. */
  getNearbyMissions: (
    lat: number,
    lng: number,
    radiusKm: number,
    serviceFilter?: ServiceCategory,
  ) => Promise<void>;
}

// ---------------------------------------------------------------------------
// Hook
// ---------------------------------------------------------------------------

export function useMission(): UseMissionReturn {
  const client = useSupabaseClient();
  const [mission, setMission] = useState<MissionsRow | null>(null);
  const [missions, setMissions] = useState<MissionsRow[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const subscriptionRef = useRef<ReturnType<typeof subscribeToMission> | null>(
    null,
  );

  // Clean up subscription on unmount
  useEffect(() => {
    return () => {
      subscriptionRef.current?.unsubscribe();
    };
  }, []);

  // -- Create help request --------------------------------------------------

  const createHelpRequest = useCallback(
    async (
      input: CreateHelpRequestInput,
      requesterId: string,
    ): Promise<MissionsRow | null> => {
      setError(null);
      setIsLoading(true);

      try {
        const validation = createHelpRequestSchema.safeParse(input);
        if (!validation.success) {
          setError(
            validation.error.errors[0]?.message ?? "Donnees invalides",
          );
          return null;
        }

        const d = validation.data;

        const meetingPoint = JSON.stringify({
          type: "Point",
          coordinates: [d.location.lng, d.location.lat],
        });

        const { data, error: insertError } = await client
          .from("missions")
          .insert({
            requester_id: requesterId,
            description: d.description,
            meeting_point: meetingPoint,
            scheduled_at: d.scheduled_date,
            scheduled_time_start: d.scheduled_time_start,
            scheduled_time_end: d.scheduled_time_end,
            is_urgent: d.is_urgent,
            notes: d.notes ?? null,
            photo_url: d.photo_url ?? null,
            voice_recording_url: d.voice_recording_url ?? null,
            status: "pending" as MissionStatus,
          })
          .select()
          .single();

        if (insertError) {
          setError(insertError.message);
          return null;
        }

        // Link service category via mission_services junction
        if (data) {
          const { data: serviceRow } = await client
            .from("services")
            .select("id")
            .eq("category", d.service_category)
            .limit(1)
            .single();

          if (serviceRow) {
            await client.from("mission_services").insert({
              mission_id: data.id,
              service_id: serviceRow.id,
            });
          }
        }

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

  // -- Get single mission with real-time ------------------------------------

  const getMission = useCallback(
    async (id: string) => {
      setError(null);
      setIsLoading(true);

      try {
        // Unsubscribe previous
        subscriptionRef.current?.unsubscribe();

        const { data, error: fetchError } = await client
          .from("missions")
          .select("*")
          .eq("id", id)
          .single();

        if (fetchError) {
          setError(fetchError.message);
          return;
        }

        setMission(data);

        // Subscribe to real-time updates
        subscriptionRef.current = subscribeToMission(
          client,
          id,
          (updated) => {
            setMission(updated);
          },
        );
      } catch (e) {
        setError(e instanceof Error ? e.message : "Erreur inconnue");
      } finally {
        setIsLoading(false);
      }
    },
    [client],
  );

  // -- Get missions list ----------------------------------------------------

  const getMissions = useCallback(
    async (filters?: MissionFilters) => {
      setError(null);
      setIsLoading(true);

      try {
        let query = client.from("missions").select("*");

        if (filters?.status) {
          query = query.eq("status", filters.status);
        }
        if (filters?.isUrgent !== undefined) {
          query = query.eq("is_urgent", filters.isUrgent);
        }
        if (filters?.requesterId) {
          query = query.eq("requester_id", filters.requesterId);
        }
        if (filters?.volunteerId) {
          query = query.eq("volunteer_id", filters.volunteerId);
        }

        query = query.order("created_at", { ascending: false });

        const { data, error: fetchError } = await query;

        if (fetchError) {
          setError(fetchError.message);
          return;
        }

        setMissions(data ?? []);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Erreur inconnue");
      } finally {
        setIsLoading(false);
      }
    },
    [client],
  );

  // -- Update status --------------------------------------------------------

  const updateStatus = useCallback(
    async (input: UpdateMissionStatusInput): Promise<boolean> => {
      setError(null);

      const validation = updateMissionStatusSchema.safeParse(input);
      if (!validation.success) {
        setError(validation.error.errors[0]?.message ?? "Donnees invalides");
        return false;
      }

      // Validate transition
      const { data: current } = await client
        .from("missions")
        .select("status")
        .eq("id", input.mission_id)
        .single();

      if (!current) {
        setError("Mission introuvable");
        return false;
      }

      const allowed = VALID_TRANSITIONS[current.status as MissionStatus];
      if (!allowed?.includes(input.status)) {
        setError(
          `Transition invalide: ${current.status} vers ${input.status}`,
        );
        return false;
      }

      const updatePayload: Record<string, unknown> = {
        status: input.status,
      };

      if (input.status === "cancelled" && input.cancelled_reason) {
        updatePayload.cancelled_reason = input.cancelled_reason;
      }

      const { error: updateError } = await client
        .from("missions")
        .update(updatePayload)
        .eq("id", input.mission_id);

      if (updateError) {
        setError(updateError.message);
        return false;
      }

      return true;
    },
    [client],
  );

  // -- Propose time slot ----------------------------------------------------

  const proposeTimeSlot = useCallback(
    async (input: ProposeTimeSlotInput): Promise<boolean> => {
      setError(null);

      const validation = proposeTimeSlotSchema.safeParse(input);
      if (!validation.success) {
        setError(validation.error.errors[0]?.message ?? "Donnees invalides");
        return false;
      }

      const d = validation.data;

      const { error: updateError } = await client
        .from("missions")
        .update({
          scheduled_at: d.scheduled_date,
          scheduled_time_start: d.scheduled_time_start,
          scheduled_time_end: d.scheduled_time_end,
          notes: d.message ?? null,
        })
        .eq("id", d.mission_id);

      if (updateError) {
        setError(updateError.message);
        return false;
      }

      return true;
    },
    [client],
  );

  // -- Accept proposal ------------------------------------------------------

  const acceptProposal = useCallback(
    async (missionId: string, volunteerId: string): Promise<boolean> => {
      setError(null);

      const { error: updateError } = await client
        .from("missions")
        .update({
          status: "accepted" as MissionStatus,
          volunteer_id: volunteerId,
        })
        .eq("id", missionId)
        .eq("status", "pending");

      if (updateError) {
        setError(updateError.message);
        return false;
      }

      return true;
    },
    [client],
  );

  // -- Decline proposal -----------------------------------------------------

  const declineProposal = useCallback(
    async (missionId: string): Promise<boolean> => {
      setError(null);

      const { error: updateError } = await client
        .from("missions")
        .update({
          status: "conflict_declined" as MissionStatus,
          volunteer_id: null,
        })
        .eq("id", missionId);

      if (updateError) {
        setError(updateError.message);
        return false;
      }

      return true;
    },
    [client],
  );

  // -- Cancel mission -------------------------------------------------------

  const cancelMission = useCallback(
    async (missionId: string, reason: string): Promise<boolean> => {
      return updateStatus({
        mission_id: missionId,
        status: "cancelled",
        cancelled_reason: reason,
      });
    },
    [updateStatus],
  );

  // -- Complete mission -----------------------------------------------------

  const completeMission = useCallback(
    async (missionId: string): Promise<boolean> => {
      return updateStatus({
        mission_id: missionId,
        status: "completed",
      });
    },
    [updateStatus],
  );

  // -- Nearby missions (PostGIS) --------------------------------------------

  const getNearbyMissions = useCallback(
    async (
      lat: number,
      lng: number,
      radiusKm: number,
      serviceFilter?: ServiceCategory,
    ) => {
      setError(null);
      setIsLoading(true);

      try {
        const { data, error: rpcError } = await client.rpc(
          "find_nearby_missions",
          {
            user_lat: lat,
            user_lng: lng,
            radius_meters: radiusKm * 1000,
            service_filter: serviceFilter ?? null,
          },
        );

        if (rpcError) {
          setError(rpcError.message);
          return;
        }

        setMissions((data as MissionsRow[]) ?? []);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Erreur inconnue");
      } finally {
        setIsLoading(false);
      }
    },
    [client],
  );

  return {
    mission,
    missions,
    isLoading,
    error,
    createHelpRequest,
    getMission,
    getMissions,
    updateStatus,
    proposeTimeSlot,
    acceptProposal,
    declineProposal,
    cancelMission,
    completeMission,
    getNearbyMissions,
  };
}
