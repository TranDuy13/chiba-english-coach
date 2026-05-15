import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: ["class"],
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    container: {
      center: true,
      padding: "1rem",
      screens: {
        sm: "640px",
        md: "736px",
        lg: "1024px",
        xl: "1440px",
      },
    },
    extend: {
      screens: {
        xs: "420px",
        sm: "641px",
        md: "736px",
        lg: "834px",
        xl: "1024px",
        "2xl": "1069px",
        "3xl": "1441px",
      },
      colors: {
        // shadcn tokens (mapped to CSS variables in globals.css)
        background: "var(--background)",
        foreground: "var(--foreground)",
        card: {
          DEFAULT: "var(--card)",
          foreground: "var(--card-foreground)",
        },
        popover: {
          DEFAULT: "var(--popover)",
          foreground: "var(--popover-foreground)",
        },
        primary: {
          DEFAULT: "var(--primary)",
          foreground: "var(--primary-foreground)",
        },
        secondary: {
          DEFAULT: "var(--secondary)",
          foreground: "var(--secondary-foreground)",
        },
        muted: {
          DEFAULT: "var(--muted)",
          foreground: "var(--muted-foreground)",
        },
        accent: {
          DEFAULT: "var(--accent)",
          foreground: "var(--accent-foreground)",
        },
        destructive: {
          DEFAULT: "var(--destructive)",
          foreground: "var(--primary-foreground)",
        },
        border: "var(--border)",
        input: "var(--input)",
        ring: "var(--ring)",
        chart: {
          "1": "var(--chart-1)",
          "2": "var(--chart-2)",
          "3": "var(--chart-3)",
          "4": "var(--chart-4)",
          "5": "var(--chart-5)",
        },
        sidebar: {
          DEFAULT: "var(--sidebar)",
          foreground: "var(--sidebar-foreground)",
          primary: "var(--sidebar-primary)",
          "primary-foreground": "var(--sidebar-primary-foreground)",
          accent: "var(--sidebar-accent)",
          "accent-foreground": "var(--sidebar-accent-foreground)",
          border: "var(--sidebar-border)",
          ring: "var(--sidebar-ring)",
        },

        // Apple DESIGN.md palette — kept as direct hex tokens
        apple: {
          // Brand & Accent
          "action-blue": "#0066cc",
          "focus-blue": "#0071e3",
          "sky-link": "#2997ff",

          // Surface
          canvas: "#ffffff",
          parchment: "#f5f5f7",
          pearl: "#fafafc",
          "tile-1": "#272729",
          "tile-2": "#2a2a2c",
          "tile-3": "#252527",
          black: "#000000",
          "chip-translucent": "#d2d2d7",

          // Text
          ink: "#1d1d1f",
          body: "#1d1d1f",
          "body-on-dark": "#ffffff",
          "body-muted": "#cccccc",
          "ink-80": "#333333",
          "ink-48": "#7a7a7a",

          // Hairlines
          "divider-soft": "#f0f0f0",
          hairline: "#e0e0e0",
        },
      },
      fontFamily: {
        sans: [
          "var(--font-sans)",
          "SF Pro Text",
          "system-ui",
          "-apple-system",
          "BlinkMacSystemFont",
          "sans-serif",
        ],
        display: [
          "var(--font-display)",
          "SF Pro Display",
          "system-ui",
          "-apple-system",
          "BlinkMacSystemFont",
          "sans-serif",
        ],
      },
      fontSize: {
        // Apple DESIGN.md typography scale — [size, { lineHeight, letterSpacing, fontWeight }]
        "hero-display": [
          "56px",
          { lineHeight: "1.07", letterSpacing: "-0.28px", fontWeight: "600" },
        ],
        "display-lg": [
          "40px",
          { lineHeight: "1.10", letterSpacing: "0", fontWeight: "600" },
        ],
        "display-md": [
          "34px",
          { lineHeight: "1.47", letterSpacing: "-0.374px", fontWeight: "600" },
        ],
        lead: [
          "28px",
          { lineHeight: "1.14", letterSpacing: "0.196px", fontWeight: "400" },
        ],
        "lead-airy": [
          "24px",
          { lineHeight: "1.5", letterSpacing: "0", fontWeight: "300" },
        ],
        tagline: [
          "21px",
          { lineHeight: "1.19", letterSpacing: "0.231px", fontWeight: "600" },
        ],
        "body-strong": [
          "17px",
          { lineHeight: "1.24", letterSpacing: "-0.374px", fontWeight: "600" },
        ],
        body: [
          "17px",
          { lineHeight: "1.47", letterSpacing: "-0.374px", fontWeight: "400" },
        ],
        "dense-link": [
          "17px",
          { lineHeight: "2.41", letterSpacing: "0", fontWeight: "400" },
        ],
        caption: [
          "14px",
          { lineHeight: "1.43", letterSpacing: "-0.224px", fontWeight: "400" },
        ],
        "caption-strong": [
          "14px",
          { lineHeight: "1.29", letterSpacing: "-0.224px", fontWeight: "600" },
        ],
        "button-large": [
          "18px",
          { lineHeight: "1.0", letterSpacing: "0", fontWeight: "300" },
        ],
        "button-utility": [
          "14px",
          { lineHeight: "1.29", letterSpacing: "-0.224px", fontWeight: "400" },
        ],
        "fine-print": [
          "12px",
          { lineHeight: "1.0", letterSpacing: "-0.12px", fontWeight: "400" },
        ],
        "micro-legal": [
          "10px",
          { lineHeight: "1.3", letterSpacing: "-0.08px", fontWeight: "400" },
        ],
        "nav-link": [
          "12px",
          { lineHeight: "1.0", letterSpacing: "-0.12px", fontWeight: "400" },
        ],
      },
      spacing: {
        // Apple DESIGN.md spacing tokens (8px base)
        xxs: "4px",
        xs: "8px",
        sm: "12px",
        md: "17px",
        lg: "24px",
        xl: "32px",
        xxl: "48px",
        section: "80px",
      },
      borderRadius: {
        // shadcn radius scale (driven by --radius CSS var)
        lg: "var(--radius)",
        md: "calc(var(--radius) - 2px)",
        sm: "calc(var(--radius) - 4px)",

        // Apple DESIGN.md radius scale
        "apple-none": "0px",
        "apple-xs": "5px",
        "apple-sm": "8px",
        "apple-md": "11px",
        "apple-lg": "18px",
        "apple-pill": "9999px",
        "apple-full": "9999px",
      },
      boxShadow: {
        // The single drop-shadow in the Apple system — reserved for product photography only.
        product: "rgba(0, 0, 0, 0.22) 3px 5px 30px 0",
      },
      backdropBlur: {
        // Sub-nav + floating sticky bar frosted-glass blur
        frosted: "20px",
      },
      backdropSaturate: {
        frosted: "1.8",
      },
      maxWidth: {
        // Apple DESIGN.md content widths
        "apple-text": "980px",
        "apple-grid": "1440px",
      },
      transitionTimingFunction: {
        apple: "cubic-bezier(0.28, 0, 0.27, 1)",
      },
      keyframes: {
        "accordion-down": {
          from: { height: "0" },
          to: { height: "var(--radix-accordion-content-height)" },
        },
        "accordion-up": {
          from: { height: "var(--radix-accordion-content-height)" },
          to: { height: "0" },
        },
      },
      animation: {
        "accordion-down": "accordion-down 0.2s ease-out",
        "accordion-up": "accordion-up 0.2s ease-out",
      },
    },
  },
  plugins: [],
};
export default config;
