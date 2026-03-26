import React from "react";
import { View, Text, Pressable } from "react-native";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

type TrendDirection = "up" | "down" | "neutral";
type CardColor = "blue" | "green" | "yellow" | "red" | "purple" | "orange";

export interface StatsCardProps {
  label: string;
  value: number | string;
  subtitle?: string;
  trend?: {
    direction: TrendDirection;
    /** e.g. "+12%" or "-3 depuis hier" */
    text: string;
  };
  color?: CardColor;
  onPress?: () => void;
}

// ---------------------------------------------------------------------------
// Color palettes
// ---------------------------------------------------------------------------

const COLOR_MAP: Record<CardColor, { bg: string; accent: string; icon: string }> = {
  blue:   { bg: "bg-blue-50",    accent: "text-blue-700",    icon: "text-blue-500" },
  green:  { bg: "bg-green-50",   accent: "text-green-700",   icon: "text-green-500" },
  yellow: { bg: "bg-amber-50",   accent: "text-amber-700",   icon: "text-amber-500" },
  red:    { bg: "bg-red-50",     accent: "text-red-700",     icon: "text-red-500" },
  purple: { bg: "bg-purple-50",  accent: "text-purple-700",  icon: "text-purple-500" },
  orange: { bg: "bg-orange-50",  accent: "text-orange-700",  icon: "text-orange-500" },
};

const TREND_STYLES: Record<TrendDirection, { color: string; arrow: string }> = {
  up:      { color: "text-green-600", arrow: "\u2191" },
  down:    { color: "text-red-600",   arrow: "\u2193" },
  neutral: { color: "text-gray-500",  arrow: "\u2192" },
};

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function StatsCard({
  label,
  value,
  subtitle,
  trend,
  color = "blue",
  onPress,
}: StatsCardProps) {
  const palette = COLOR_MAP[color];
  const trendStyle = trend ? TREND_STYLES[trend.direction] : null;

  const content = (
    <View
      className={`${palette.bg} rounded-2xl p-5 border border-gray-100 min-w-[200px]`}
      accessible
      accessibilityRole="summary"
      accessibilityLabel={`${label}: ${value}${trend ? `, tendance ${trend.text}` : ""}`}
    >
      {/* Label */}
      <Text className="text-sm font-medium text-gray-500 mb-1" numberOfLines={1}>
        {label}
      </Text>

      {/* Value row */}
      <View className="flex-row items-end gap-2 mb-1">
        <Text className={`text-3xl font-bold ${palette.accent}`}>
          {typeof value === "number" ? value.toLocaleString("fr-FR") : value}
        </Text>

        {trendStyle && trend && (
          <View className="flex-row items-center mb-1">
            <Text className={`text-sm font-semibold ${trendStyle.color}`}>
              {trendStyle.arrow} {trend.text}
            </Text>
          </View>
        )}
      </View>

      {/* Subtitle */}
      {subtitle && (
        <Text className="text-xs text-gray-400" numberOfLines={1}>
          {subtitle}
        </Text>
      )}
    </View>
  );

  if (onPress) {
    return (
      <Pressable
        onPress={onPress}
        className="active:opacity-80"
        accessibilityRole="button"
        accessibilityHint={`Voir les details de ${label}`}
      >
        {content}
      </Pressable>
    );
  }

  return content;
}
