import { vi } from 'vitest';

// jsdom does not implement scrolling; vue-router calls it on navigation.
window.scrollTo = vi.fn();
