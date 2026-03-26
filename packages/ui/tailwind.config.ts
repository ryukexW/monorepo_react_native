import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: [
    "./src/**/*.{ts,tsx}",
    "../../apps/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        // -- Beneficiary (Orange/Amber) --
        beneficiary: {
          50: "#FFF8F0",
          100: "#FFEDD5",
          200: "#FED7AA",
          300: "#FDBA74",
          400: "#FB923C",
          500: "#F97316",  // primary
          600: "#EA580C",
          700: "#C2410C",
          800: "#9A3412",
          900: "#7C2D12",
        },
        // -- Volunteer (Purple/Violet) --
        volunteer: {
          50: "#FAF5FF",
          100: "#F3E8FF",
          200: "#E9D5FF",
          300: "#D8B4FE",
          400: "#C084FC",
          500: "#A855F7",  // primary
          600: "#9333EA",
          700: "#7E22CE",
          800: "#6B21A8",
          900: "#581C87",
        },
        // -- Success (Green) --
        success: {
          50: "#F0FDF4",
          100: "#DCFCE7",
          200: "#BBF7D0",
          300: "#86EFAC",
          400: "#4ADE80",
          500: "#22C55E",  // primary
          600: "#16A34A",
          700: "#15803D",
          800: "#166534",
          900: "#14532D",
        },
        // -- Warning (Yellow) --
        warning: {
          50: "#FEFCE8",
          100: "#FEF9C3",
          200: "#FEF08A",
          300: "#FDE047",
          400: "#FACC15",
          500: "#EAB308",  // primary
          600: "#CA8A04",
          700: "#A16207",
          800: "#854D0E",
          900: "#713F12",
        },
        // -- Danger (Red) --
        danger: {
          50: "#FEF2F2",
          100: "#FEE2E2",
          200: "#FECACA",
          300: "#FCA5A5",
          400: "#F87171",
          500: "#EF4444",  // primary
          600: "#DC2626",
          700: "#B91C1C",
          800: "#991B1B",
          900: "#7F1D1D",
        },
        // -- Surface / Backgrounds --
        surface: {
          beige: "#F5F0E8",
          cream: "#FDF8F0",
          white: "#FFFFFF",
          dark: "#1A1A2E",
          "dark-card": "#24243E",
        },
        // -- Neutrals --
        neutral: {
          50: "#FAFAFA",
          100: "#F5F5F5",
          200: "#E5E5E5",
          300: "#D4D4D4",
          400: "#A3A3A3",
          500: "#737373",
          600: "#525252",
          700: "#404040",
          800: "#262626",
          900: "#171717",
        },
      },
      spacing: {
        // Minimum 44px touch targets (iOS HIG / WCAG 2.5.8)
        "touch": "44px",
        "touch-lg": "56px",
        "touch-xl": "64px",
      },
      fontSize: {
        // Normal tier
        "body": ["16px", { lineHeight: "24px" }],
        "body-sm": ["14px", { lineHeight: "20px" }],
        "caption": ["12px", { lineHeight: "16px" }],
        "heading": ["24px", { lineHeight: "32px", fontWeight: "700" }],
        "subheading": ["18px", { lineHeight: "26px", fontWeight: "600" }],
        "label": ["14px", { lineHeight: "20px", fontWeight: "600" }],
        // Large tier (125% scale)
        "body-lg": ["20px", { lineHeight: "30px" }],
        "body-sm-lg": ["18px", { lineHeight: "26px" }],
        "caption-lg": ["15px", { lineHeight: "20px" }],
        "heading-lg": ["30px", { lineHeight: "40px", fontWeight: "700" }],
        "subheading-lg": ["22px", { lineHeight: "32px", fontWeight: "600" }],
        "label-lg": ["18px", { lineHeight: "26px", fontWeight: "600" }],
        // Very Large tier (150% scale)
        "body-xl": ["24px", { lineHeight: "36px" }],
        "body-sm-xl": ["21px", { lineHeight: "30px" }],
        "caption-xl": ["18px", { lineHeight: "24px" }],
        "heading-xl": ["36px", { lineHeight: "48px", fontWeight: "700" }],
        "subheading-xl": ["27px", { lineHeight: "38px", fontWeight: "600" }],
        "label-xl": ["21px", { lineHeight: "30px", fontWeight: "600" }],
      },
      borderRadius: {
        "card": "16px",
        "button": "12px",
        "input": "12px",
        "pill": "9999px",
        "sheet": "24px",
      },
      minHeight: {
        "touch": "44px",
        "touch-lg": "56px",
      },
      minWidth: {
        "touch": "44px",
        "touch-lg": "56px",
      },
      boxShadow: {
        "card": "0 2px 8px rgba(0, 0, 0, 0.08)",
        "card-hover": "0 4px 16px rgba(0, 0, 0, 0.12)",
        "sheet": "0 -4px 24px rgba(0, 0, 0, 0.12)",
        "toast": "0 4px 12px rgba(0, 0, 0, 0.15)",
      },
      animation: {
        "pulse-ring": "pulse-ring 1.5s cubic-bezier(0.4, 0, 0.6, 1) infinite",
        "fade-in": "fade-in 200ms ease-out",
        "slide-up": "slide-up 300ms ease-out",
      },
      keyframes: {
        "pulse-ring": {
          "0%": { transform: "scale(1)", opacity: "0.6" },
          "100%": { transform: "scale(2)", opacity: "0" },
        },
        "fade-in": {
          "0%": { opacity: "0" },
          "100%": { opacity: "1" },
        },
        "slide-up": {
          "0%": { transform: "translateY(100%)" },
          "100%": { transform: "translateY(0)" },
        },
      },
    },
  },
  plugins: [],
};

export default config;
