// Shared helpers for the scenery scenes (made in code, no image files): a bin that frees everything a scene owns.

/** Everything a scene made here owns, to free in one go. */
export class Bin {
  private items: { dispose(): void }[] = [];
  add<T extends { dispose(): void }>(x: T): T { this.items.push(x); return x; }
  dispose() { for (const x of this.items) x.dispose(); this.items = []; }
}
