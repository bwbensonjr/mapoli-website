import "@testing-library/jest-dom/vitest";

// jsdom has no ResizeObserver, which Svelte's size bindings use.
if (typeof globalThis.ResizeObserver === "undefined") {
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
}
