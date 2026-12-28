<script lang="ts">
  // The Leaflet map: one shaded, clickable layer (the base layer or the
  // overlay); the other one as outlines that ignore the pointer; the selection
  // outline, which stays when the layers change; the outline of a feature
  // hovered in a table; and labels, on the shaded layer or the one chosen, that fit.
  import type { Feature } from "geojson";
  import L from "leaflet";
  import { untrack } from "svelte";
  import { getApp } from "../app.svelte";
  import LoadError from "../components/LoadError.svelte";
  import { geometryBounds, pointInGeometry, type AreaFeature } from "../data/geo";
  import { candidateLabel } from "../format";
  import { boxProbes, placeLabels, type LabelCandidate } from "../labels";
  import { isOffice, layerOf, type LayerId } from "../layers";
  import { fillOpacity, mapColorFill, NO_DATA, PARTY_NAMES, partyFill, pviFill, type Fill } from "../shading";
  import type { Shading } from "../state/view";
  import Legend from "./Legend.svelte";

  // OpenStreetMap's standard tiles, as on mapoli.us: keyless, with the streets,
  // place names, water, and parks that show where a district is. The site's
  // light traffic, Referer, and attribution meet the OSM tile usage policy. If
  // that changes, Esri World Street Map is the keyless fallback. (Esri World
  // Light Gray Canvas showed too little; CARTO now stamps keyless tiles.)
  const TILES = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
  const TILE_ATTRIBUTION =
    '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';
  const TILE_MAX_NATIVE_ZOOM = 19;
  const LABEL_HEIGHT = 14;
  const LABEL_FONT = "600 11px system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";

  const OVERLAY_STYLES: Record<LayerId, L.PathOptions> = {
    precinct: { color: "#6e7781", weight: 0.6, opacity: 0.9 },
    "city-town": { color: "#24292f", weight: 1.6, opacity: 0.8, dashArray: "4 3" },
    "state-rep": { color: "#6639ba", weight: 1.8, opacity: 0.9 },
    "state-senate": { color: "#1a7f37", weight: 2.2, opacity: 0.9 },
    "gov-council": { color: "#bc4c00", weight: 2.6, opacity: 0.9 },
    "us-house": { color: "#0a0a0a", weight: 3.2, opacity: 0.85 },
  };

  /** Leaflet passes GeoJSON options to each path it creates, renderer included. */
  type GeoOptions = L.GeoJSONOptions & { renderer?: L.Renderer };

  const app = getApp();
  const reduceMotion =
    typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

  let container: HTMLDivElement;
  let map = $state.raw<L.Map | null>(null);
  let renderers: Record<"shaded" | "outlines" | "selection" | "highlight", L.Canvas>;
  let labelGroup: L.LayerGroup;
  let shading: Shading = "pvi";
  let opacity: number | null = null;
  /** The shaded layer's border weight step, from the zoom; see borderWeight. */
  let borderStep = 0;

  // Create the map once the container is in the page.
  $effect(() => {
    const m = L.map(container, {
      zoomSnap: 0.25,
      minZoom: 7,
      maxZoom: 16,
      zoomAnimation: !reduceMotion,
      fadeAnimation: !reduceMotion,
      markerZoomAnimation: !reduceMotion,
    });
    const panes = { shaded: 410, outlines: 420, selection: 430, highlight: 440, labels: 450, pin: 460 };
    for (const [name, z] of Object.entries(panes)) {
      const pane = m.createPane(name);
      pane.style.zIndex = String(z);
      // Only the shaded layer takes the pointer; the canvases above it would
      // otherwise swallow its clicks and hovers.
      if (name !== "shaded") pane.style.pointerEvents = "none";
    }
    m.getPane("labels")?.setAttribute("aria-hidden", "true");
    renderers = {
      shaded: L.canvas({ pane: "shaded", padding: 0.3, tolerance: 0 }),
      outlines: L.canvas({ pane: "outlines", padding: 0.3 }),
      selection: L.canvas({ pane: "selection", padding: 0.3 }),
      highlight: L.canvas({ pane: "highlight", padding: 0.3 }),
    };
    L.tileLayer(TILES, {
      attribution: TILE_ATTRIBUTION,
      maxZoom: 19,
      maxNativeZoom: TILE_MAX_NATIVE_ZOOM,
      detectRetina: false,
    }).addTo(m);
    labelGroup = L.layerGroup().addTo(m);

    m.setMaxBounds(stateLatLngBounds().pad(0.5));
    fitState(m, false);
    new ResetViewControl({ position: "topleft" }).addTo(m);
    m.on("moveend zoomend resize", drawLabels);
    borderStep = stepFor(m.getZoom());
    // Shaded layer borders grow heavier as the map zooms in.
    m.on("zoomend", () => {
      const step = stepFor(m.getZoom());
      if (step === borderStep) return;
      borderStep = step;
      built?.geo.setStyle(styleFeature);
    });

    const observer = typeof ResizeObserver === "function" ? new ResizeObserver(() => m.invalidateSize()) : null;
    observer?.observe(container);
    map = m;
    return () => {
      observer?.disconnect();
      m.remove();
      map = null;
    };
  });

  // Load precinct shapes the first time precincts are shown or selected, and
  // precinct rows when precincts are shaded or labeled.
  $effect(() => {
    const view = app.view;
    const shown = view.base === "precinct" || view.overlay === "precinct";
    if (shown || layerOf(view.selected ?? "") === "precinct") app.precinctShapes.ensure();
    if (view.shadedLayer === "precinct" || view.labeledLayer === "precinct") app.precinctRows.ensure();
  });

  // The shaded layer: rebuilt when the layer changes, restyled when the
  // shading or the precinct rows change.
  let built: { layer: LayerId; features: AreaFeature[]; geo: L.GeoJSON } | null = null;
  $effect(() => {
    const m = map;
    if (!m) return;
    const layer = app.view.shadedLayer;
    const nextShading = app.view.effectiveShading;
    const nextOpacity = app.view.opacity;
    const features = layer === "precinct" ? app.precinctShapes.value : app.geometry.layer(layer);
    if (layer === "precinct") void app.precinctRows.value;
    untrack(() => {
      shading = nextShading;
      opacity = nextOpacity;
      if (!features) {
        built?.geo.remove();
        built = null;
        return;
      }
      if (built && built.layer === layer && built.features === features) {
        built.geo.options.style = styleFeature;
        built.geo.setStyle(styleFeature);
        return;
      }
      built?.geo.remove();
      const geo = createShaded(features);
      geo.addTo(m);
      built = { layer, features, geo };
    });
  });

  // The unshaded layer, base or overlay, drawn as outlines.
  let outlineLayer: L.Layer | null = null;
  $effect(() => {
    const m = map;
    if (!m) return;
    const layer = app.view.outlinedLayer;
    const precincts = app.precinctShapes.value;
    untrack(() => {
      outlineLayer?.remove();
      outlineLayer = null;
      if (!layer) return;
      const features = layer === "precinct" ? precincts : app.geometry.layer(layer);
      if (!features) return;
      const options: GeoOptions = {
        renderer: renderers.outlines,
        interactive: false,
        style: { ...OVERLAY_STYLES[layer], fill: false },
      };
      outlineLayer = L.geoJSON(features, options).addTo(m);
    });
  });

  // The selection outline; the map fits a new selection once. The selected
  // shaded feature also gets a fainter fill, and the previous one gets its
  // normal fill back.
  let selectionLayer: L.FeatureGroup | null = null;
  let fittedTo: string | null = null;
  let lightened: string | null = null;
  $effect(() => {
    const m = map;
    if (!m) return;
    const id = app.view.selected;
    if (id && layerOf(id) === "precinct") void app.precinctShapes.value;
    untrack(() => {
      restyleShaded(new Set([lightened, id]));
      lightened = id;
      selectionLayer?.remove();
      selectionLayer = null;
      if (!id) {
        fittedTo = null;
        return;
      }
      const feature = app.geometry.feature(id);
      if (!feature) return;
      selectionLayer = outline(feature, renderers.selection, [
        { color: "#ffffff", weight: 9, opacity: 0.9 },
        { color: "#111111", weight: 4, opacity: 1 },
      ]).addTo(m);
      if (fittedTo !== id) {
        fittedTo = id;
        m.fitBounds(selectionLayer.getBounds(), {
          padding: [24, 24],
          maxZoom: 15,
          animate: !reduceMotion,
        });
      }
    });
  });

  // The feature whose table row is hovered or focused.
  let highlightLayer: L.FeatureGroup | null = null;
  $effect(() => {
    const m = map;
    if (!m) return;
    const id = app.highlight;
    if (id && layerOf(id) === "precinct") void app.precinctShapes.value;
    untrack(() => {
      highlightLayer?.remove();
      highlightLayer = null;
      const feature = id ? app.geometry.feature(id) : undefined;
      if (!feature) return;
      highlightLayer = outline(feature, renderers.highlight, [
        { color: "#ffffff", weight: 9, opacity: 0.8 },
        { color: "#d97706", weight: 4, opacity: 1, fill: true, fillColor: "#f59e0b", fillOpacity: 0.2 },
      ]).addTo(m);
    });
  });

  // The located address's pin, above every layer. A new pin, or a pin from the
  // URL with nothing selected at startup, is shown at street level.
  let pinMarker: L.Marker | null = null;
  let pinFitSeen = untrack(() => app.pinFit);
  let pinStartup = true;
  $effect(() => {
    const m = map;
    if (!m) return;
    const at = app.view.at;
    const label = app.pinLabel;
    const request = app.pinFit;
    untrack(() => {
      pinMarker?.remove();
      pinMarker = null;
      const startup = pinStartup;
      pinStartup = false;
      if (!at || !label) return;
      const icon = L.divIcon({
        className: "address-pin",
        html:
          `<div role="img" aria-label="${escapeHtml(label)}">` +
          '<svg viewBox="0 0 28 36" width="28" height="36" aria-hidden="true" focusable="false">' +
          '<path d="M14 1C7 1 1.5 6.4 1.5 13.3 1.5 22.5 14 35 14 35s12.5-12.5 12.5-21.7C26.5 6.4 21 1 14 1z" ' +
          'fill="#c2410c" stroke="#fff" stroke-width="2"/><circle cx="14" cy="13" r="4.5" fill="#fff"/></svg></div>',
        iconSize: [28, 36],
        iconAnchor: [14, 35],
      });
      pinMarker = L.marker([at[0], at[1]], { pane: "pin", icon, interactive: false, keyboard: false }).addTo(m);
      if (request !== pinFitSeen || (startup && !app.view.selected)) {
        m.setView([at[0], at[1]], 16, { animate: !reduceMotion });
      }
      pinFitSeen = request;
    });
  });

  function escapeHtml(text: string): string {
    return text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  }

  // Labels for the labeled layer, recomputed when it changes and after each move.
  interface LabelItem {
    id: string;
    text: string;
    lng: number;
    lat: number;
    width: number;
    bounds: [number, number, number, number];
    area: number;
    geometry: AreaFeature["geometry"];
  }
  let labelItems: LabelItem[] = [];
  $effect(() => {
    const m = map;
    const layer = app.view.labeledLayer;
    const features = layer === "precinct" ? app.precinctShapes.value : app.geometry.layer(layer);
    const rows = layer === "precinct" ? app.precinctRows.value : null;
    untrack(() => {
      labelItems = m && features ? labelItemsFor(features, layer, rows !== null) : [];
      drawLabels();
    });
  });

  // Fit the whole state when asked: by the reset view button or the page title.
  let stateFitSeen = untrack(() => app.stateFit);
  $effect(() => {
    const m = map;
    const request = app.stateFit;
    if (!m || request === stateFitSeen) return;
    stateFitSeen = request;
    untrack(() => fitState(m, !reduceMotion));
  });

  function stateLatLngBounds(): L.LatLngBounds {
    const [west, south, east, north] = stateBounds();
    return L.latLngBounds([south, west], [north, east]);
  }

  function fitState(m: L.Map, animate: boolean): void {
    m.fitBounds(stateLatLngBounds(), { animate });
  }

  /** A button under the zoom buttons that shows the whole state. */
  const ResetViewControl = L.Control.extend({
    onAdd(): HTMLElement {
      const bar = L.DomUtil.create("div", "leaflet-bar reset-view");
      const button = L.DomUtil.create("button", "", bar);
      button.type = "button";
      button.title = "Show all of Massachusetts";
      button.setAttribute("aria-label", "Show all of Massachusetts");
      button.innerHTML =
        '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false">' +
        '<path d="M2 6V2h4M10 2h4v4M14 10v4h-4M6 14H2v-4" fill="none" stroke="currentColor" stroke-width="1.8"/>' +
        "</svg>";
      L.DomEvent.disableClickPropagation(bar);
      L.DomEvent.on(button, "click", (event) => {
        L.DomEvent.preventDefault(event);
        app.requestStateFit();
      });
      return bar;
    },
  });

  function stateBounds(): [number, number, number, number] {
    let bounds: [number, number, number, number] = [Infinity, Infinity, -Infinity, -Infinity];
    for (const f of app.geometry.layer("city-town") ?? []) {
      const [w, s, e, n] = geometryBounds(f.geometry);
      bounds = [Math.min(bounds[0], w), Math.min(bounds[1], s), Math.max(bounds[2], e), Math.max(bounds[3], n)];
    }
    return Number.isFinite(bounds[0]) ? bounds : [-73.51, 41.24, -69.93, 42.89];
  }

  function createShaded(features: AreaFeature[]): L.GeoJSON {
    const options: GeoOptions = {
      renderer: renderers.shaded,
      style: styleFeature,
      onEachFeature: (feature, layer) => {
        const id = String(feature.id);
        const path = layer as L.Path;
        path.bindTooltip(() => tooltip(id), {
          sticky: true,
          direction: "top",
          offset: [0, -12],
          className: "feature-tooltip",
        });
        path.on("click", () => app.choose(id));
        path.on("mouseover", () => {
          path.setStyle({ color: "#000000", weight: borderWeight(id) + 2, opacity: 1 });
          path.bringToFront();
        });
        path.on("mouseout", () => geo.resetStyle(path));
      },
    };
    const geo = L.geoJSON(features, options);
    return geo;
  }

  /** Reapply styleFeature to the shaded layer features with these ids. */
  function restyleShaded(ids: Set<string | null>): void {
    const geo = built?.geo;
    if (!geo) return;
    geo.eachLayer((layer) => {
      const id = String((layer as L.Path & { feature?: Feature }).feature?.id ?? "");
      if (ids.has(id)) geo.resetStyle(layer);
    });
  }

  function styleFeature(feature?: Feature): L.PathOptions {
    const id = String(feature?.id ?? "");
    const fill = fillFor(id);
    return {
      color: "#1f2328",
      weight: borderWeight(id),
      opacity: 0.85,
      fill: true,
      fillColor: fill.kind === "color" ? fill.color : (hatch() as unknown as string),
      fillOpacity: fillOpacity(shading, id === app.view.selected, opacity),
    };
  }

  /** Zoom steps: statewide, regional, and town or closer. */
  function stepFor(zoom: number): number {
    return zoom < 9 ? 0 : zoom < 11 ? 1 : 2;
  }

  /** Border weight in pixels: precincts lighter, every layer heavier zoomed in. */
  function borderWeight(id: string): number {
    const weights = layerOf(id) === "precinct" ? [0.5, 0.9, 1.4] : [1, 1.5, 2.2];
    return weights[borderStep];
  }

  function fillFor(id: string): Fill {
    const layer = layerOf(id);
    if (shading === "colors") return mapColorFill(layer ? app.geometry.colors(layer)?.get(id) : undefined);
    if (shading === "party") return partyFill(app.atlas.district(id)?.incumbent.party_code);
    if (layer === "precinct") return pviFill(app.precinctRows.value?.get(id)?.pvi?.value);
    if (layer === "city-town") return pviFill(app.atlas.municipality(id)?.pvi.value);
    return pviFill(app.atlas.district(id)?.pvi.value);
  }

  let pattern: CanvasPattern | string | undefined;
  /** The no-data fill: diagonal hatching, or plain gray where canvas patterns fail. */
  function hatch(): CanvasPattern | string {
    if (pattern !== undefined) return pattern;
    const canvas = document.createElement("canvas");
    canvas.width = 8;
    canvas.height = 8;
    const ctx = canvas.getContext("2d");
    if (!ctx) return (pattern = NO_DATA.color);
    ctx.fillStyle = NO_DATA.color;
    ctx.fillRect(0, 0, 8, 8);
    ctx.strokeStyle = NO_DATA.hatch;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (const offset of [-8, 0, 8]) {
      ctx.moveTo(offset, 8);
      ctx.lineTo(offset + 8, 0);
    }
    ctx.stroke();
    return (pattern = ctx.createPattern(canvas, "repeat") ?? NO_DATA.color);
  }

  function tooltip(id: string): HTMLElement {
    const el = document.createElement("div");
    const line = (text: string, strong = false) => {
      const div = document.createElement("div");
      div.textContent = text;
      if (strong) div.className = "tooltip-name";
      el.append(div);
    };
    const layer = layerOf(id);
    if (isOffice(layer)) {
      const d = app.atlas.district(id);
      if (!d) return el;
      line(d.short_name, true);
      line(candidateLabel(d.incumbent));
      if (shading === "party") line(PARTY_NAMES[d.incumbent.party_code]);
      else line(`PVI ${d.pvi.label}`);
    } else if (layer === "city-town") {
      const m = app.atlas.municipality(id);
      if (!m) return el;
      line(m.name, true);
      line(`PVI ${m.pvi.label}`);
    } else {
      const p = app.precinctRows.value?.get(id);
      line(p?.name ?? id.replace("precinct/", ""), true);
      if (p) line(p.pvi ? `PVI ${p.pvi.label}` : "PVI unavailable");
    }
    return el;
  }

  function outline(feature: AreaFeature, renderer: L.Canvas, styles: L.PathOptions[]): L.FeatureGroup {
    return L.featureGroup(
      styles.map((style) =>
        L.geoJSON(feature, { renderer, interactive: false, style: { fill: false, ...style } } as GeoOptions),
      ),
    );
  }

  let measureContext: CanvasRenderingContext2D | null | undefined;
  function measure(text: string): number {
    if (measureContext === undefined) {
      measureContext = document.createElement("canvas").getContext("2d");
      if (measureContext) measureContext.font = LABEL_FONT;
    }
    return Math.ceil(measureContext ? measureContext.measureText(text).width : text.length * 6.5) + 6;
  }

  function labelText(id: string, layer: LayerId): string | null {
    if (layer === "city-town") return app.atlas.municipality(id)?.name ?? null;
    if (layer === "precinct") {
      const p = app.precinctRows.value?.get(id);
      return p ? p.short_name : null;
    }
    return app.atlas.district(id)?.short_name ?? null;
  }

  function labelItemsFor(features: AreaFeature[], layer: LayerId, haveRows: boolean): LabelItem[] {
    if (layer === "precinct" && !haveRows) return [];
    const items: LabelItem[] = [];
    for (const f of features) {
      const text = labelText(f.id, layer);
      if (!text) continue;
      const bounds = geometryBounds(f.geometry);
      items.push({
        id: f.id,
        text,
        lng: f.properties.lx,
        lat: f.properties.ly,
        width: measure(text),
        bounds,
        area: (bounds[2] - bounds[0]) * (bounds[3] - bounds[1]),
        geometry: f.geometry,
      });
    }
    return items;
  }

  function drawLabels() {
    const m = map;
    if (!m || !labelGroup) return;
    labelGroup.clearLayers();
    const size = m.getSize();
    const candidates: LabelCandidate<LabelItem>[] = [];
    for (const item of labelItems) {
      const p = m.latLngToContainerPoint([item.lat, item.lng]);
      if (p.x < 0 || p.y < 0 || p.x > size.x || p.y > size.y) continue;
      const sw = m.latLngToContainerPoint([item.bounds[1], item.bounds[0]]);
      const ne = m.latLngToContainerPoint([item.bounds[3], item.bounds[2]]);
      candidates.push({
        item,
        x: p.x,
        y: p.y,
        width: item.width,
        height: LABEL_HEIGHT,
        featureWidth: ne.x - sw.x,
        featureHeight: sw.y - ne.y,
        priority: item.area,
      });
    }
    const frame = container.getBoundingClientRect();
    const blocked = [...(container.parentElement?.querySelectorAll(".legend, .map-status") ?? [])].map((el) => {
      const r = el.getBoundingClientRect();
      return { x0: r.left - frame.left, y0: r.top - frame.top, x1: r.right - frame.left, y1: r.bottom - frame.top };
    });
    const placed = placeLabels(
      candidates,
      { width: size.x, height: size.y },
      (item, box) =>
        boxProbes(box).every(([x, y]) => {
          const ll = m.containerPointToLatLng([x, y]);
          return pointInGeometry(ll.lng, ll.lat, item.geometry);
        }),
      blocked,
    );
    for (const { item, box } of placed) {
      const span = document.createElement("span");
      span.textContent = item.text;
      L.marker(m.containerPointToLatLng([(box.x0 + box.x1) / 2, (box.y0 + box.y1) / 2]), {
        pane: "labels",
        interactive: false,
        keyboard: false,
        icon: L.divIcon({
          className: "map-label",
          html: span,
          iconSize: [item.width, LABEL_HEIGHT],
          iconAnchor: [item.width / 2, LABEL_HEIGHT / 2],
        }),
      }).addTo(labelGroup);
    }
  }
</script>

<div class="map-frame">
  <div
    class="map"
    bind:this={container}
    role="region"
    aria-label="Map of Massachusetts. Every feature can also be found with search or the tables in the panel."
  ></div>
  <Legend />
  {#if app.precinctShapes.status === "loading" || (app.view.shadedLayer === "precinct" && app.precinctRows.status === "loading")}
    <div class="map-status" role="status">Loading precinct shapes...</div>
  {:else if app.precinctShapes.status === "error" && app.precinctShapes.error}
    <div class="map-error">
      <LoadError error={app.precinctShapes.error} onretry={() => app.precinctShapes.ensure()} />
    </div>
  {/if}
</div>

<style>
  .map-frame {
    position: relative;
    flex: 1;
    min-height: 0;
    display: flex;
  }

  .map {
    flex: 1;
    min-height: 0;
    background: #eef1f4;
  }

  .map-status {
    position: absolute;
    top: 0.75rem;
    left: 50%;
    transform: translateX(-50%);
    z-index: 1000;
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 999px;
    padding: 0.3rem 0.9rem;
    box-shadow: 0 1px 4px rgb(0 0 0 / 15%);
    font-size: 0.9rem;
  }

  .map-error {
    position: absolute;
    top: 0.5rem;
    left: 3.5rem;
    right: 0.5rem;
    z-index: 1000;
  }

  :global(.reset-view button) {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 30px;
    height: 30px;
    padding: 0;
    border: none;
    border-radius: 4px;
    background: #fff;
    color: #333;
    cursor: pointer;
  }

  :global(.reset-view button:hover) {
    background: #f4f4f4;
  }

  :global(.reset-view button:focus-visible) {
    outline: 2px solid #1d4ed8;
    outline-offset: 1px;
  }

  :global(.address-pin) {
    background: none;
    border: none;
    filter: drop-shadow(0 1px 2px rgb(0 0 0 / 40%));
  }

  :global(.map-label) {
    display: flex;
    align-items: center;
    justify-content: center;
    font: 600 11px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
    color: #1f2328;
    white-space: nowrap;
    text-shadow:
      0 0 2px #fff,
      0 0 2px #fff,
      0 0 3px #fff;
    pointer-events: none;
  }

  :global(.feature-tooltip) {
    font-size: 0.85rem;
    line-height: 1.35;
  }

  :global(.feature-tooltip .tooltip-name) {
    font-weight: 700;
  }
</style>
