/**
 * Clerk's own screens (shown only for extra steps such as a second factor) drawn with Pilott's
 * tokens, so they follow the dark and light themes like everything else.
 */
export const clerkAppearance = {
  variables: {
    colorPrimary: "var(--color-primary)",
    colorPrimaryForeground: "#ffffff",
    colorDanger: "var(--color-danger)",
    colorBackground: "var(--color-surface)",
    colorForeground: "var(--color-ink)",
    colorMuted: "var(--color-raised)",
    colorMutedForeground: "var(--color-ink-secondary)",
    colorInput: "var(--color-raised)",
    colorInputForeground: "var(--color-ink)",
    colorNeutral: "var(--color-ink)",
    colorBorder: "var(--color-line-strong)",
    colorRing: "var(--color-primary-text)",
    colorModalBackdrop: "rgb(0 0 0 / 0.6)",
    fontFamily: "var(--font-sans)",
    borderRadius: "12px",
  },
  elements: {
    rootBox: "w-full",
    cardBox: "w-full shadow-none",
    card: "w-full bg-transparent shadow-none p-0",
  },
};
