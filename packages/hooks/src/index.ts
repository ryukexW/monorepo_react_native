// ---------------------------------------------------------------------------
// @voir-ensemble/hooks - Shared React hooks
// ---------------------------------------------------------------------------

export {
  useAuth,
  useSupabaseClient,
  type UseAuthReturn,
} from "./useAuth";

export {
  useMission,
  type UseMissionReturn,
  type MissionFilters,
} from "./useMission";

export {
  useRealtime,
  type UseRealtimeReturn,
  type RealtimeSubscription,
  type RealtimeEvent,
} from "./useRealtime";

export {
  useMap,
  type UseMapReturn,
  type MapUserPin,
  type MapFilters,
  type MapViewMode,
} from "./useMap";

export {
  useAccessibility,
  type UseAccessibilityReturn,
} from "./useAccessibility";

export {
  useNotifications,
  type UseNotificationsReturn,
} from "./useNotifications";

export {
  useChat,
  type UseChatReturn,
} from "./useChat";

export {
  useProfile,
  type UseProfileReturn,
} from "./useProfile";
