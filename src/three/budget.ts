// The heavy-scene budget (pure, no three.js): of the scenery scenes on screen (the Home diorama, Barfi on the trail,
// the streak lantern, the profile shelf) only ONE animates at a time. The others keep the last frame they drew,
// standing still, until they become the one on screen most. Low-end phones (a Galaxy A15) then only ever pay for one
// moving WebGL scene, drawn by one shared renderer (three/hub.ts).

export interface Candidate {
  id: number;
  /** How much of the scene is on screen, in px² (0 when off screen or the tab is hidden). */
  visibleArea: number;
  /** Weight: a scene the learner is looking at on purpose (Barfi on the trail) beats the scenery around it. */
  priority: number;
  /** A scene that never moves (reduced motion, nothing to animate) does not need the budget. */
  animated: boolean;
}

/** The one scene allowed to animate now, or null when none is on screen. Ties go to the lower id (the older scene). */
export function pickActive(cands: readonly Candidate[]): number | null {
  let best: Candidate | null = null, bestScore = 0;
  for (const c of cands) {
    if (!c.animated || c.visibleArea <= 0) continue;
    const score = c.visibleArea * c.priority;
    if (score > bestScore || (score === bestScore && best && c.id < best.id)) { best = c; bestScore = score; }
  }
  return best ? best.id : null;
}
