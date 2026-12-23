import { useSyncExternalStore } from "react";

// The sub-course a learner has open, per course (software engineering: introduction, web, Python...). Kept on the
// device: it only decides which sub-course the home path shows and which one "continue" opens.
const KEY = (course: string) => `barfi-track:${course}`;
const listeners = new Set<() => void>();

export function getTrack(course: string): string | null {
  try { return localStorage.getItem(KEY(course)); } catch { return null; }
}
export function setTrack(course: string, section: string) {
  try { localStorage.setItem(KEY(course), section); } catch { /* private mode: just not remembered */ }
  listeners.forEach((l) => l());
}
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
export const useTrack = (course: string) => useSyncExternalStore(subscribe, () => getTrack(course), () => null);
