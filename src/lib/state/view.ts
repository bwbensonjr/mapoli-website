// The atlas's view state and its URL fragment form:
//   #/<layer>/<slug>?base=<layer>&overlays=a,b&shade=pvi|party|colors&tab=<tab>
// Values equal to the defaults are left out, so the default view is "".
import { isLayer, isOffice, LAYERS, type LayerId } from "../layers";

export type Shading = "pvi" | "party" | "colors";

export interface ViewState {
  /** The selected feature's identifier, such as "state-rep/tenth-suffolk". */
  selected: string | null;
  base: LayerId;
  overlays: LayerId[];
  shading: Shading;
  tab: string;
}

export const DEFAULT_TAB = "overview";

export const DEFAULT_VIEW: ViewState = Object.freeze({
  selected: null,
  base: "state-rep",
  overlays: [],
  shading: "colors",
  tab: DEFAULT_TAB,
}) as ViewState;

const SHADINGS: readonly Shading[] = ["pvi", "party", "colors"];
const ID_PATTERN = /^[a-z0-9-]+\/[a-z0-9-]+$/;
const TAB_PATTERN = /^[a-z-]+$/;

/** The shadings a base layer offers: party only for district layers. */
export function shadingsFor(base: LayerId): Shading[] {
  return isOffice(base) ? ["pvi", "party", "colors"] : ["pvi", "colors"];
}

/** Enforce the rules that tie the fields together. */
export function normalize(state: ViewState): ViewState {
  const overlays = LAYERS.filter((l) => l !== state.base && state.overlays.includes(l));
  const shading = shadingsFor(state.base).includes(state.shading) ? state.shading : DEFAULT_VIEW.shading;
  return { ...state, overlays, shading };
}

export function parseFragment(hash: string): ViewState {
  const text = hash.replace(/^#/, "");
  const q = text.indexOf("?");
  const path = q >= 0 ? text.slice(0, q) : text;
  const params = new URLSearchParams(q >= 0 ? text.slice(q + 1) : "");

  let selected: string | null = null;
  const id = safeDecode(path.replace(/^\/+|\/+$/g, ""));
  if (id && ID_PATTERN.test(id)) selected = id;

  const base = params.get("base");
  const overlays = params.get("overlays");
  const shade = params.get("shade");
  const tab = params.get("tab");
  return normalize({
    selected,
    base: isLayer(base) ? base : DEFAULT_VIEW.base,
    overlays:
      overlays === null
        ? [...DEFAULT_VIEW.overlays]
        : overlays.split(",").filter((l): l is LayerId => isLayer(l)),
    shading: SHADINGS.includes(shade as Shading) ? (shade as Shading) : DEFAULT_VIEW.shading,
    tab: tab && TAB_PATTERN.test(tab) ? tab : DEFAULT_TAB,
  });
}

export function serializeFragment(state: ViewState): string {
  const s = normalize(state);
  const params: string[] = [];
  if (s.base !== DEFAULT_VIEW.base) params.push(`base=${s.base}`);
  if (!sameLayers(s.overlays, normalize({ ...DEFAULT_VIEW, base: s.base }).overlays)) {
    params.push(`overlays=${s.overlays.join(",")}`);
  }
  if (s.shading !== DEFAULT_VIEW.shading) params.push(`shade=${s.shading}`);
  if (s.tab !== DEFAULT_TAB) params.push(`tab=${s.tab}`);
  const path = s.selected ? `/${s.selected}` : "/";
  if (path === "/" && params.length === 0) return "";
  return `#${path}${params.length ? `?${params.join("&")}` : ""}`;
}

export function sameView(a: ViewState, b: ViewState): boolean {
  return serializeFragment(a) === serializeFragment(b);
}

function sameLayers(a: LayerId[], b: LayerId[]): boolean {
  return a.length === b.length && a.every((l, i) => l === b[i]);
}

function safeDecode(text: string): string {
  try {
    return decodeURIComponent(text);
  } catch {
    return text;
  }
}
