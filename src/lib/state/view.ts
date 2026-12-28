// The atlas's view state and its URL fragment form:
//   #/<layer>/<slug>?base=<layer>&overlay=<layer>&shade-on=overlay
//     &shade=pvi|party|colors&labels-on=base|overlay&opacity=<10-90>&tab=<tab>
//     &at=<lat>,<lng>
// Values equal to the defaults are left out, so the default view is "".
import { inMassachusettsBox } from "../geocode";
import { isLayer, isOffice, layerOf, type LayerId } from "../layers";

export type Shading = "pvi" | "party" | "colors";
/** Which layer the user chose to shade. */
export type ShadeOn = "base" | "overlay";
/** Which layer carries the labels: the shaded one, or a fixed one. */
export type LabelsOn = "shaded" | "base" | "overlay";

/** The fill opacity slider's range and step, in whole percent. */
export const OPACITY_MIN = 10;
export const OPACITY_MAX = 90;
export const OPACITY_STEP = 5;

export interface ViewState {
  /** The selected feature's identifier, such as "state-rep/tenth-suffolk". */
  selected: string | null;
  base: LayerId;
  /** The one outline overlay, or null for none. */
  overlay: LayerId | null;
  shadeOn: ShadeOn;
  shading: Shading;
  labelsOn: LabelsOn;
  /** Fill opacity in whole percent, or null for each shading's default. */
  opacity: number | null;
  tab: string;
  /** A located address's point as [latitude, longitude], or null; never the address itself. */
  at: [number, number] | null;
  /** A URL overlay value that was not a layer that can be overlaid; never written back. */
  overlayError: string | null;
}

export const DEFAULT_TAB = "overview";

export const DEFAULT_VIEW: ViewState = Object.freeze({
  selected: null,
  base: "state-rep",
  overlay: null,
  shadeOn: "base",
  shading: "colors",
  labelsOn: "shaded",
  opacity: null,
  tab: DEFAULT_TAB,
  at: null,
  overlayError: null,
}) as ViewState;

/** Decimal places kept for a pinned point: about a meter. */
export const POINT_DECIMALS = 5;

const SHADINGS: readonly Shading[] = ["pvi", "party", "colors"];
const LABELS_ON: readonly LabelsOn[] = ["shaded", "base", "overlay"];
const ID_PATTERN = /^[a-z0-9-]+\/[a-z0-9-]+$/;
const TAB_PATTERN = /^[a-z-]+$/;

/** The shadings a base layer offers: party only for district layers. */
export function shadingsFor(base: LayerId): Shading[] {
  return isOffice(base) ? ["pvi", "party", "colors"] : ["pvi", "colors"];
}

/** Enforce the rules that tie the fields together. */
export function normalize(state: ViewState): ViewState {
  const overlay = state.overlay === state.base ? null : state.overlay;
  const shadeOn: ShadeOn = overlay === null ? "base" : state.shadeOn;
  // Kept if either shown layer offers it; effectiveShading picks what is drawn.
  const offered = [state.base, overlay].some((l) => l !== null && shadingsFor(l).includes(state.shading));
  const shading = offered ? state.shading : DEFAULT_VIEW.shading;
  const labelsOn: LabelsOn = overlay === null ? "shaded" : state.labelsOn;
  return { ...state, overlay, shadeOn, shading, labelsOn, opacity: snapOpacity(state.opacity), at: roundPoint(state.at) };
}

/** A point rounded for the URL, or null when it is not in or near Massachusetts. */
export function roundPoint(point: [number, number] | null): [number, number] | null {
  if (point === null) return null;
  const [lat, lng] = point;
  if (!inMassachusettsBox(lng, lat)) return null;
  const f = 10 ** POINT_DECIMALS;
  return [Math.round(lat * f) / f, Math.round(lng * f) / f];
}

const POINT_PATTERN = /^(-?\d{1,3}(?:\.\d+)?),(-?\d{1,3}(?:\.\d+)?)$/;

function parsePoint(value: string | null): [number, number] | null {
  const match = value === null ? null : POINT_PATTERN.exec(value);
  return match ? roundPoint([Number(match[1]), Number(match[2])]) : null;
}

/** An opacity snapped to the slider's nearest step, or null when missing or out of range. */
export function snapOpacity(value: number | null): number | null {
  if (value === null || !Number.isFinite(value) || value < OPACITY_MIN || value > OPACITY_MAX) return null;
  return Math.round(value / OPACITY_STEP) * OPACITY_STEP;
}

/**
 * The layer drawn filled and clickable. The overlay is shaded when the user
 * chose it, or while a district is selected, unless the user picked the base
 * layer during that selection (`dismissedFor`).
 */
export function shadedLayer(state: ViewState, dismissedFor: string | null = null): LayerId {
  if (state.overlay === null) return state.base;
  if (state.shadeOn === "overlay") return state.overlay;
  if (autoShadesOverlay(state) && dismissedFor !== state.selected) return state.overlay;
  return state.base;
}

/** Whether the selection moves the shading to the overlay. */
export function autoShadesOverlay(state: ViewState): boolean {
  return state.overlay !== null && state.selected !== null && isOffice(layerOf(state.selected));
}

/** The layer that carries the labels: the shaded one unless the user fixed it. */
export function labeledLayer(state: ViewState, dismissedFor: string | null = null): LayerId {
  if (state.overlay === null || state.labelsOn === "shaded") return shadedLayer(state, dismissedFor);
  return state.labelsOn === "base" ? state.base : state.overlay;
}

/** The layer drawn as outlines: whichever of base and overlay is not shaded. */
export function outlinedLayer(state: ViewState, dismissedFor: string | null = null): LayerId | null {
  if (state.overlay === null) return null;
  return shadedLayer(state, dismissedFor) === state.base ? state.overlay : state.base;
}

/** The shading as drawn: map colors when the shaded layer does not offer the chosen one. */
export function effectiveShading(state: ViewState, dismissedFor: string | null = null): Shading {
  return shadingsFor(shadedLayer(state, dismissedFor)).includes(state.shading)
    ? state.shading
    : DEFAULT_VIEW.shading;
}

export function parseFragment(hash: string): ViewState {
  const text = hash.replace(/^#/, "");
  const q = text.indexOf("?");
  const path = q >= 0 ? text.slice(0, q) : text;
  const params = new URLSearchParams(q >= 0 ? text.slice(q + 1) : "");

  let selected: string | null = null;
  const id = safeDecode(path.replace(/^\/+|\/+$/g, ""));
  if (id && ID_PATTERN.test(id)) selected = id;

  const baseParam = params.get("base");
  const base = isLayer(baseParam) ? baseParam : DEFAULT_VIEW.base;
  const overlayParam = params.get("overlay");
  const validOverlay = isLayer(overlayParam) && overlayParam !== base;
  const shade = params.get("shade");
  const tab = params.get("tab");
  const labelsOn = params.get("labels-on");
  const opacity = params.get("opacity");
  return normalize({
    selected,
    base,
    overlay: validOverlay ? overlayParam : null,
    shadeOn: params.get("shade-on") === "overlay" ? "overlay" : "base",
    shading: SHADINGS.includes(shade as Shading) ? (shade as Shading) : DEFAULT_VIEW.shading,
    labelsOn: LABELS_ON.includes(labelsOn as LabelsOn) ? (labelsOn as LabelsOn) : DEFAULT_VIEW.labelsOn,
    opacity: opacity !== null && /^\d+$/.test(opacity) ? Number(opacity) : null,
    tab: tab && TAB_PATTERN.test(tab) ? tab : DEFAULT_TAB,
    at: parsePoint(params.get("at")),
    overlayError: overlayParam !== null && !validOverlay ? overlayParam : null,
  });
}

export function serializeFragment(state: ViewState): string {
  const s = normalize(state);
  const params: string[] = [];
  if (s.base !== DEFAULT_VIEW.base) params.push(`base=${s.base}`);
  if (s.overlay !== null) params.push(`overlay=${s.overlay}`);
  if (s.shadeOn !== DEFAULT_VIEW.shadeOn) params.push(`shade-on=${s.shadeOn}`);
  if (s.shading !== DEFAULT_VIEW.shading) params.push(`shade=${s.shading}`);
  if (s.labelsOn !== DEFAULT_VIEW.labelsOn) params.push(`labels-on=${s.labelsOn}`);
  if (s.opacity !== null) params.push(`opacity=${s.opacity}`);
  if (s.tab !== DEFAULT_TAB) params.push(`tab=${s.tab}`);
  if (s.at !== null) params.push(`at=${s.at[0].toFixed(POINT_DECIMALS)},${s.at[1].toFixed(POINT_DECIMALS)}`);
  const path = s.selected ? `/${s.selected}` : "/";
  if (path === "/" && params.length === 0) return "";
  return `#${path}${params.length ? `?${params.join("&")}` : ""}`;
}

export function sameView(a: ViewState, b: ViewState): boolean {
  return serializeFragment(a) === serializeFragment(b);
}

function safeDecode(text: string): string {
  try {
    return decodeURIComponent(text);
  } catch {
    return text;
  }
}
