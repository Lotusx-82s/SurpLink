// tailwind.config.cjs
module.exports = {
  content: [
    "./index.html",
    "./src/**/*.{js,jsx,ts,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ["Inter", "-apple-system", "BlinkMacSystemFont", "Segoe UI", "Roboto", "sans-serif"],
      },
      colors: {
        // Deep Natural Emerald / Forest Green matching reference
        primary: {
          DEFAULT: "#047857",
          hover: "#065F46",
          dark: "#064E3B",
          light: "#ECFDF5",
        },
        secondary: {
          DEFAULT: "#10B981",
          hover: "#059669",
          light: "#F0FDF4",
        },
        accent: {
          DEFAULT: "#D99A2B",
          hover: "#B45309",
          light: "#FEF3C7",
        },
        background: "#FFFFFF",
        surface: "#FFFFFF",
        charcoal: {
          DEFAULT: "#0F172A",
          secondary: "#475569",
          muted: "#94A3B8",
        },
        border: "#E2E8F0",
        status: {
          success: "#059669",
          warning: "#D99A2B",
          error: "#DC2626",
          info: "#0284C7",
        },
        success: "#059669",
        warning: "#D99A2B",
        error: "#DC2626",
        info: "#0284C7",
      },
      borderRadius: {
        DEFAULT: "0.5rem",
        lg: "0.5rem",
        xl: "0.75rem",
      },
      boxShadow: {
        sm: "0 1px 2px 0 rgba(0, 0, 0, 0.05)",
        card: "0 1px 3px 0 rgba(15, 23, 42, 0.06), 0 1px 2px -1px rgba(15, 23, 42, 0.04)",
        dropdown: "0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -2px rgba(0, 0, 0, 0.06)",
        modal: "0 20px 25px -5px rgba(15, 23, 42, 0.1), 0 8px 10px -6px rgba(15, 23, 42, 0.06)",
      },
    },
  },
  plugins: [],
};
