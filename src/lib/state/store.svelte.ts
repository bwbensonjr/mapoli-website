// The view state shared by the map and panel, kept in step with the URL.
// A new selection adds a history entry; other changes replace the current one.
import { layerOf, type LayerId } from "../layers";
import {
  autoShadesOverlay,
  DEFAULT_TAB,
  DEFAULT_VIEW,
  effectiveShading,
  labeledLayer,
  type LabelsOn,
  normalize,
  outlinedLayer,
  parseFragment,
  sameView,
  serializeFragment,
  shadedLayer,
  type ShadeOn,
  type Shading,
  type ViewState,
} from "./view";

/** The parts of the browser's history the store uses, so tests can fake them. */
export interface HistoryPort {
  hash(): string;
  push(hash: string): void;
  replace(hash: string): void;
  /** Call `onPop` when Back or Forward changes the URL; returns an unsubscribe function. */
  listen(onPop: () => void): () => void;
}

export function browserHistory(win: Window = window): HistoryPort {
  const url = (hash: string) => `${win.location.pathname}${win.location.search}${hash}`;
  return {
    hash: () => win.location.hash,
    push: (hash) => win.history.pushState(null, "", url(hash)),
    replace: (hash) => win.history.replaceState(null, "", url(hash)),
    listen(onPop) {
      win.addEventListener("popstate", onPop);
      win.addEventListener("hashchange", onPop);
      return () => {
        win.removeEventListener("popstate", onPop);
        win.removeEventListener("hashchange", onPop);
      };
    },
  };
}

export class ViewStore {
  #state = $state.raw<ViewState>(parseFragment(""));
  /** The district for which the user picked base shading during the automatic switch; not in the URL. */
  #dismissedFor = $state<string | null>(null);
  #port: HistoryPort;
  #unlisten: () => void;

  constructor(port: HistoryPort) {
    this.#port = port;
    this.#state = parseFragment(port.hash());
    const canonical = serializeFragment(this.#state);
    if (canonical !== port.hash().replace(/^#$/, "")) port.replace(canonical);
    this.#unlisten = port.listen(() => {
      const next = parseFragment(this.#port.hash());
      if (sameView(next, this.#state)) return;
      if (next.selected !== this.#state.selected) this.#dismissedFor = null;
      this.#state = next;
    });
  }

  get state(): ViewState {
    return this.#state;
  }

  get selected(): string | null {
    return this.#state.selected;
  }

  get base(): LayerId {
    return this.#state.base;
  }

  get overlay(): LayerId | null {
    return this.#state.overlay;
  }

  get shadeOn(): ShadeOn {
    return this.#state.shadeOn;
  }

  /** The URL overlay value that could not be used, if any. */
  get overlayError(): string | null {
    return this.#state.overlayError;
  }

  /** The stored shading choice. */
  get shading(): Shading {
    return this.#state.shading;
  }

  get labelsOn(): LabelsOn {
    return this.#state.labelsOn;
  }

  /** The layer that carries the labels. */
  get labeledLayer(): LayerId {
    return labeledLayer(this.#state, this.#dismissedFor);
  }

  /** The user's fill opacity in whole percent, or null for each shading's default. */
  get opacity(): number | null {
    return this.#state.opacity;
  }

  /** The layer drawn filled and clickable. */
  get shadedLayer(): LayerId {
    return shadedLayer(this.#state, this.#dismissedFor);
  }

  /** The layer drawn as outlines, or null with no overlay. */
  get outlinedLayer(): LayerId | null {
    return outlinedLayer(this.#state, this.#dismissedFor);
  }

  /** The shading as drawn on the shaded layer. */
  get effectiveShading(): Shading {
    return effectiveShading(this.#state, this.#dismissedFor);
  }

  get tab(): string {
    return this.#state.tab;
  }

  /** The located address's point as [latitude, longitude], or null. */
  get at(): [number, number] | null {
    return this.#state.at;
  }

  /**
   * Select a feature, or clear the selection with null. The tab is kept when
   * the new feature is of the same kind, unless `tab` is given.
   */
  select(id: string | null, tab?: string): void {
    const current = this.#state;
    const sameKind = id !== null && current.selected !== null && layerKind(id) === layerKind(current.selected);
    const nextTab = tab ?? (sameKind ? current.tab : DEFAULT_TAB);
    if (id === current.selected && nextTab === current.tab) return;
    this.#commit({ ...current, selected: id, tab: id === null ? DEFAULT_TAB : nextTab }, "push");
  }

  /** Pin a located point, clearing the selection so its panel shows. Adds a history entry. */
  locate(point: [number, number]): void {
    this.#commit({ ...this.#state, selected: null, tab: DEFAULT_TAB, at: point }, "push");
  }

  /** Remove the pin. Adds a history entry. */
  clearPin(): void {
    if (this.#state.at === null) return;
    this.#commit({ ...this.#state, at: null }, "push");
  }

  setBase(base: LayerId): void {
    this.#commit({ ...this.#state, base }, "replace");
  }

  setOverlay(overlay: LayerId | null): void {
    this.#commit({ ...this.#state, overlay, overlayError: null }, "replace");
  }

  /**
   * Choose the shaded layer. Picking the base layer while a selected district
   * has moved the shading to the overlay holds for that district.
   */
  setShadeOn(shadeOn: ShadeOn): void {
    const next = { ...this.#state, shadeOn };
    this.#dismissedFor = shadeOn === "base" && autoShadesOverlay(next) ? next.selected : null;
    this.#commit(next, "replace");
  }

  setShading(shading: Shading): void {
    this.#commit({ ...this.#state, shading }, "replace");
  }

  setLabelsOn(labelsOn: LabelsOn): void {
    this.#commit({ ...this.#state, labelsOn }, "replace");
  }

  setOpacity(opacity: number | null): void {
    this.#commit({ ...this.#state, opacity }, "replace");
  }

  setTab(tab: string): void {
    this.#commit({ ...this.#state, tab }, "replace");
  }

  /**
   * Return to the default view. Adds a history entry only when the view
   * changes; an overlay error alone is cleared in place.
   */
  reset(): void {
    if (sameView(DEFAULT_VIEW, this.#state)) {
      this.#commit({ ...DEFAULT_VIEW }, "replace");
      return;
    }
    this.#dismissedFor = null;
    this.#commit({ ...DEFAULT_VIEW }, "push");
  }

  destroy(): void {
    this.#unlisten();
  }

  #commit(next: ViewState, how: "push" | "replace"): void {
    const state = normalize(next);
    if (sameView(state, this.#state) && state.overlayError === this.#state.overlayError) return;
    if (state.selected !== this.#state.selected) this.#dismissedFor = null;
    this.#state = state;
    const hash = serializeFragment(state);
    if (how === "push") this.#port.push(hash);
    else this.#port.replace(hash);
  }
}

/** Districts of any office count as one kind, so their tabs carry over. */
function layerKind(id: string): string {
  const layer = layerOf(id);
  if (layer === "precinct" || layer === "city-town") return layer;
  return "district";
}
