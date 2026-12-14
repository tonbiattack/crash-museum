import { vi } from 'vitest';

// jsdom does not implement scrolling; vue-router calls it on navigation.
window.scrollTo = vi.fn();

// Node 26 exposes an experimental `localStorage` global that is unavailable
// without `--localstorage-file`, which shadows jsdom's implementation. Install
// a small in-memory localStorage so progress tests and the app shell work.
const store = new Map<string, string>();

Object.defineProperty(window, 'localStorage', {
  configurable: true,
  value: {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      store.set(key, String(value));
    },
    removeItem: (key: string) => {
      store.delete(key);
    },
    clear: () => {
      store.clear();
    },
    key: (index: number) => [...store.keys()][index] ?? null,
    get length() {
      return store.size;
    },
  },
});
