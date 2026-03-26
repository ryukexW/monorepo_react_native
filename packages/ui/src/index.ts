// ---------------------------------------------------------------------------
// @voir-ensemble/ui - Accessible component library
// ---------------------------------------------------------------------------

// -- Context & Provider -----------------------------------------------------
export {
  AccessibilityProvider,
  useAccessibilityContext,
  type AccessibilityContextValue,
  type AccessibilityProviderProps,
  type VisionLevel,
  type TextSize,
} from "./AccessibilityProvider";

// -- Core components --------------------------------------------------------
export { Button, type ButtonProps, type ButtonVariant, type ButtonColor, type ButtonSize } from "./Button";
export { Card, type CardProps } from "./Card";
export { Input, type InputProps } from "./Input";
export { Text, type TextProps, type TextVariant } from "./Text";
export { Avatar, type AvatarProps, type AvatarRole, type AvatarSize } from "./Avatar";
export { Badge, type BadgeProps, type BadgeStatus } from "./Badge";

// -- Overlays ---------------------------------------------------------------
export { Modal, type ModalProps } from "./Modal";
export { BottomSheet, type BottomSheetProps } from "./BottomSheet";
export { Toast, type ToastProps, type ToastType } from "./Toast";

// -- Form controls ----------------------------------------------------------
export { Toggle, type ToggleProps } from "./Toggle";
export { RadioCard, type RadioCardProps } from "./RadioCard";
export { UploadZone, type UploadZoneProps } from "./UploadZone";

// -- Media ------------------------------------------------------------------
export { AudioPlayer, type AudioPlayerProps } from "./AudioPlayer";
export { MicrophoneRecorder, type MicrophoneRecorderProps } from "./MicrophoneRecorder";

// -- Map --------------------------------------------------------------------
export { MapView, type MapViewProps } from "./MapView";
export { MapPin, type MapPinProps, type MapPinData, type PinRole } from "./MapPin";
export { FilterPanel, type FilterPanelProps, type ServiceCategory } from "./FilterPanel";

// -- Chat & notifications ---------------------------------------------------
export { ChatBubble, type ChatBubbleProps } from "./ChatBubble";
export {
  NotificationCard,
  type NotificationCardProps,
  type NotificationAction,
  type NotificationType,
} from "./NotificationCard";

// -- Progress ---------------------------------------------------------------
export { ProgressIndicator, type ProgressIndicatorProps, type ProgressVariant } from "./ProgressIndicator";
