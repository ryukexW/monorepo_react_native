import React from "react";
import { Text as RNText, type TextProps as RNTextProps } from "react-native";
import { useAccessibilityContext, type TextSize } from "./AccessibilityProvider";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type TextVariant =
  | "heading"
  | "subheading"
  | "body"
  | "body-sm"
  | "caption"
  | "label";

export interface TextProps extends RNTextProps {
  /** Visual variant of the text. Defaults to "body". */
  variant?: TextVariant;
  /** Additional NativeWind className. */
  className?: string;
  children: React.ReactNode;
}

// ---------------------------------------------------------------------------
// Size mapping
// ---------------------------------------------------------------------------

const VARIANT_CLASSES: Record<TextSize, Record<TextVariant, string>> = {
  normal: {
    heading: "text-heading font-bold",
    subheading: "text-subheading font-semibold",
    body: "text-body",
    "body-sm": "text-body-sm",
    caption: "text-caption",
    label: "text-label font-semibold",
  },
  large: {
    heading: "text-heading-lg font-bold",
    subheading: "text-subheading-lg font-semibold",
    body: "text-body-lg",
    "body-sm": "text-body-sm-lg",
    caption: "text-caption-lg",
    label: "text-label-lg font-semibold",
  },
  very_large: {
    heading: "text-heading-xl font-bold",
    subheading: "text-subheading-xl font-semibold",
    body: "text-body-xl",
    "body-sm": "text-body-sm-xl",
    caption: "text-caption-xl",
    label: "text-label-xl font-semibold",
  },
};

const ROLE_MAP: Record<TextVariant, RNTextProps["accessibilityRole"]> = {
  heading: "header",
  subheading: "header",
  body: "text",
  "body-sm": "text",
  caption: "text",
  label: "text",
};

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function Text({
  variant = "body",
  className = "",
  children,
  accessibilityRole,
  ...rest
}: TextProps) {
  const { textSize, darkMode } = useAccessibilityContext();

  const sizeClasses = VARIANT_CLASSES[textSize]?.[variant] ?? VARIANT_CLASSES.normal[variant];
  const colorClass = darkMode ? "text-neutral-100" : "text-neutral-900";
  const role = accessibilityRole ?? ROLE_MAP[variant];

  return (
    <RNText
      accessibilityRole={role}
      className={`${colorClass} ${sizeClasses} ${className}`}
      {...rest}
    >
      {children}
    </RNText>
  );
}
