// The view state shared by the map and panel, kept in step with the URL.
// A new selection adds a history entry; other changes replace the current one.
import { layerOf, type LayerId } from "../layers";
import {
  DEFAULT_TAB,
  normalize,
  parseFragment,
  sameView,
  serializeFragment,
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
  #port: HistoryPort;
  #unlisten: () => void;

  constructor(port: HistoryPort) {
    this.#port = port;
    this.#state = parseFragment(port.hash());
    const canonical = serializeFragment(this.#state);
    if (canonical !== port.hash().replace(/^#$/, "")) port.replace(canonical);
    this.#unlisten = port.listen(() => {
      const next = parseFragment(this.#port.hash());
      if (!sameView(next, this.#state)) this.#state = next;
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

  get overlays(): LayerId[] {
    return this.#state.overlays;
  }

  get shading(): Shading {
    return this.#state.shading;
  }

  get tab(): string {
    return this.#state.tab;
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

  setBase(base: LayerId): void {
    this.#commit({ ...this.#state, base }, "replace");
  }

  setOverlay(layer: LayerId, on: boolean): void {
    const overlays = this.#state.overlays.filter((l) => l !== layer);
    if (on) overlays.push(layer);
    this.#commit({ ...this.#state, overlays }, "replace");
  }

  setShading(shading: Shading): void {
    this.#commit({ ...this.#state, shading }, "replace");
  }

  setTab(tab: string): void {
    this.#commit({ ...this.#state, tab }, "replace");
  }

  destroy(): void {
    this.#unlisten();
  }

  #commit(next: ViewState, how: "push" | "replace"): void {
    const state = normalize(next);
    if (sameView(state, this.#state)) return;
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
