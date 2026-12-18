/**
 * Up to two initials: the first letters of First name and Last name; with only
 * one of them, its first two letters; with neither, the start of the email.
 */
export function initialsOf(
  firstName: string | null | undefined,
  lastName: string | null | undefined,
  email?: string | null,
): string {
  const first = (firstName ?? "").trim();
  const last = (lastName ?? "").trim();
  if (first && last) return (first[0] + last[0]).toUpperCase();
  if (first || last) return (first || last).slice(0, 2).toUpperCase();
  const local = (email ?? "").split("@")[0].replace(/[^a-z0-9]/gi, "");
  return local.slice(0, 2).toUpperCase() || "?";
}

/** Avatar colours; each keeps white initials at a contrast of at least 4.5:1. */
export const AVATAR_COLORS = [
  "#1d4ed8", // blue
  "#047857", // green
  "#b91c1c", // red
  "#6d28d9", // violet
  "#c2410c", // orange
  "#0f766e", // teal
  "#be185d", // pink
  "#4338ca", // indigo
  "#a16207", // amber
  "#15803d", // emerald
  "#9333ea", // purple
  "#475569", // slate
] as const;

/**
 * Trainer colours: each looks clearly different from the others. Initials use
 * `initialsTextColor`, so they stay readable on light colours too.
 */
export const TRAINER_COLOR_OPTIONS = [
  { value: "teal", label: "Teal", hex: "#0f766e" },
  { value: "lime", label: "Lime green", hex: "#84cc16" },
  { value: "olive", label: "Olive", hex: "#5c6b00" },
  { value: "yellow", label: "Yellow", hex: "#facc15" },
  { value: "beige", label: "Beige", hex: "#e7d5b0" },
  { value: "orange", label: "Orange", hex: "#fb923c" },
  { value: "brown", label: "Brown", hex: "#78350f" },
  { value: "pink", label: "Pink", hex: "#be185d" },
  { value: "fuchsia", label: "Fuchsia", hex: "#a21caf" },
  { value: "violet", label: "Violet", hex: "#6d28d9" },
  { value: "gray", label: "Gray", hex: "#71717a" },
  { value: "black", label: "Black", hex: "#18181b" },
] as const;

/** Relative luminance (WCAG) of a "#rrggbb" colour. */
function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((index) => {
    const value = parseInt(hex.slice(index, index + 2), 16) / 255;
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** White initials on dark colours; near-black on light ones (Yellow, Beige, ...), whichever reads at 4.5:1. */
export const initialsTextColor = (hex: string): string => (1.05 / (luminance(hex) + 0.05) >= 4.5 ? "#ffffff" : "#18181b");

/** A stable index into a list of the given length, from an id. */
function hashIndex(key: string | number, length: number): number {
  let hash = 0;
  for (const character of String(key)) hash = (hash * 31 + character.charCodeAt(0)) >>> 0;
  return hash % length;
}

/** The same colour for the same user every time, from their id. */
export const avatarColor = (key: string | number): string => AVATAR_COLORS[hashIndex(key, AVATAR_COLORS.length)];

/** A trainer's chosen colour, or an automatic one from their id, both from the trainer colours. */
export function trainerColor(id: number, color?: string | null): string {
  const chosen = TRAINER_COLOR_OPTIONS.find((option) => option.value === color);
  return (chosen ?? TRAINER_COLOR_OPTIONS[hashIndex(id, TRAINER_COLOR_OPTIONS.length)]).hex;
}

/** Inline style for an initials badge: the colour as background, with readable initials. */
export const initialsStyle = (hex: string) => ({ background: hex, color: initialsTextColor(hex) });
