// Shading scales for the base layer. The map and the legend read the same
// objects, so the legend always describes what is drawn.
import type { Shading } from "./state/view";

/**
 * PVI saturates at this many points either way. Half of all precincts, and
 * nearly all of Boston's, lean more than D+15, so a narrower scale would draw
 * most of them in one shade.
 */
export const PVI_CLAMP = 40;

/**
 * Diverging stops from most Republican to most Democratic, the 11 classes of
 * ColorBrewer RdBu. The stops sit closer together near EVEN, where small
 * differences matter most, and keep distinct shades out to the clamp.
 */
export const PVI_STOPS: readonly { value: number; color: string }[] = [
  { value: -40, color: "#67001f" },
  { value: -30, color: "#b2182b" },
  { value: -20, color: "#d6604d" },
  { value: -10, color: "#f4a582" },
  { value: -5, color: "#fddbc7" },
  { value: 0, color: "#f7f7f7" },
  { value: 5, color: "#d1e5f0" },
  { value: 10, color: "#92c5de" },
  { value: 20, color: "#4393c3" },
  { value: 30, color: "#2166ac" },
  { value: 40, color: "#053061" },
];

/** Legend ticks, evenly spaced so they line up with the ramp. */
export const PVI_TICKS: readonly number[] = [-40, -20, 0, 20, 40];

export const PARTY_COLORS: Record<"D" | "R" | "O", string> = {
  D: "#2f6db5",
  R: "#c0392b",
  O: "#8e6fb3",
};

export const PARTY_NAMES: Record<"D" | "R" | "O", string> = {
  D: "Democratic",
  R: "Republican",
  O: "Other or unenrolled",
};

/** Fill for features with no value: light gray, hatched on the map. */
export const NO_DATA = { color: "#d9d9d9", hatch: "#8c8c8c", label: "No data" } as const;

/**
 * Map colors: soft, distinct fills (ColorBrewer Set3, minus its gray and the
 * shades closest to the party colors). Neighbors never share one.
 */
export const MAP_COLORS: readonly string[] = [
  "#8dd3c7",
  "#ffffb3",
  "#bebada",
  "#fdb462",
  "#b3de69",
  "#fccde5",
  "#ccebc5",
  "#ffed6f",
];

export function mapColorFill(index: number | undefined): Fill {
  return index === undefined ? { kind: "no-data" } : { kind: "color", color: MAP_COLORS[index % MAP_COLORS.length] };
}

/**
 * Fill opacity by shading, low enough that the basemap's streets, place
 * names, water, and parks read through every color. Map colors sit higher
 * because their palette is already pale. The map and the legend both use
 * these, so legend colors match the map. At 0.45 over OSM's land color, PVI
 * D+15, D+25, and D+35 still differ by about 8 to 10 CIELAB delta E.
 */
export const FILL_OPACITY: Record<Shading, number> = {
  pvi: 0.45,
  party: 0.45,
  colors: 0.5,
};

/** The selected feature's fill: faint, so its geography is the clearest. */
export const SELECTED_FILL_OPACITY = 0.15;

/**
 * Fill opacity for a shading. `percent` is the user's setting from the fill
 * opacity slider, or null for the defaults above. With a setting, the
 * selected feature's fill is a third of it, today's ratio of 0.15 to 0.45, so
 * it stays lighter than its neighbors at every setting.
 */
export function fillOpacity(shading: Shading, selected = false, percent: number | null = null): number {
  if (percent === null) return selected ? SELECTED_FILL_OPACITY : FILL_OPACITY[shading];
  const normal = percent / 100;
  return selected ? normal / 3 : normal;
}

export type Fill = { kind: "color"; color: string } | { kind: "no-data" };

export function clampPvi(value: number): number {
  return Math.max(-PVI_CLAMP, Math.min(PVI_CLAMP, value));
}

export function pviColor(value: number): string {
  const v = clampPvi(value);
  for (let i = 1; i < PVI_STOPS.length; i++) {
    const lo = PVI_STOPS[i - 1];
    const hi = PVI_STOPS[i];
    if (v <= hi.value) return mix(lo.color, hi.color, (v - lo.value) / (hi.value - lo.value));
  }
  return PVI_STOPS[PVI_STOPS.length - 1].color;
}

export function pviFill(value: number | null | undefined): Fill {
  return value === null || value === undefined || Number.isNaN(value)
    ? { kind: "no-data" }
    : { kind: "color", color: pviColor(value) };
}

export function partyFill(code: "D" | "R" | "O" | null | undefined): Fill {
  return code ? { kind: "color", color: PARTY_COLORS[code] } : { kind: "no-data" };
}

export interface LegendItem {
  label: string;
  fill: Fill;
}

export interface Legend {
  title: string;
  note: string | null;
  /** For PVI: a continuous ramp, with the stops' positions labeled. */
  ramp: { color: string; label: string }[] | null;
  items: LegendItem[];
}

export function legendFor(shading: Shading): Legend {
  if (shading === "pvi") {
    return {
      title: "Partisan Voting Index",
      note: `Leans past ${PVI_CLAMP} points share the darkest shade.`,
      ramp: PVI_TICKS.map((value) => ({ color: pviColor(value), label: pviTick(value) })),
      items: [{ label: NO_DATA.label, fill: { kind: "no-data" } }],
    };
  }
  if (shading === "party") {
    return {
      title: "Incumbent's party",
      note: null,
      ramp: null,
      items: (["D", "R", "O"] as const).map((code) => ({
        label: PARTY_NAMES[code],
        fill: partyFill(code),
      })),
    };
  }
  return {
    title: "Map colors",
    note: "Colors only tell neighboring areas apart; they carry no meaning.",
    ramp: null,
    items: [],
  };
}

/** A legend tick label: "R+15", "R+7.5", "EVEN", "D+15". */
export function pviTick(value: number): string {
  if (value === 0) return "EVEN";
  return `${value > 0 ? "D" : "R"}+${Math.abs(value)}`;
}

/** CSS background for a legend swatch, hatched for no data. */
export function swatchBackground(fill: Fill): string {
  if (fill.kind === "color") return fill.color;
  return `repeating-linear-gradient(45deg, ${NO_DATA.hatch} 0 1.5px, ${NO_DATA.color} 1.5px 5px)`;
}

function mix(a: string, b: string, t: number): string {
  const ca = rgb(a);
  const cb = rgb(b);
  const channel = (i: number) => Math.round(ca[i] + (cb[i] - ca[i]) * t);
  return `#${[0, 1, 2].map((i) => channel(i).toString(16).padStart(2, "0")).join("")}`;
}

function rgb(hex: string): [number, number, number] {
  const n = Number.parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
