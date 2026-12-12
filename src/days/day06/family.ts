// The family as dressed on Day 1 (Elf Yourselves), as saved in this browser.
// Other games load them from here so the same elves turn up again.
import { load } from '../../lib/storage';
import { drawElf, drawPet, type Outfit } from './elf';

// What the other games use: written only when Save is pressed on Day 1.
export const OUTFITS_KEY = 'day06.elves';
export const NAMES_KEY = 'day06.names'; // the names typed under the elves (kept in this browser only)
// Day 1's work in progress since the last Save, so it survives a reload.
export const DRAFT_OUTFITS_KEY = 'day06.elves.draft';
export const DRAFT_NAMES_KEY = 'day06.names.draft';
export const PET = 3; // the fourth one is the family pet (a dog or a cat)
export const KID = 2; // the third one is the kid: a shorter elf

export const DEFAULT_OUTFITS: Outfit[] = [
  { hat: { style: 0, color: 0 }, ears: { style: 0 }, tunic: { style: 1, color: 0 }, shoes: { style: 1, color: 3 }, extra: { style: 0, color: 0 } },
  { hat: { style: 2, color: 1 }, ears: { style: 1 }, tunic: { style: 2, color: 1 }, shoes: { style: 0, color: 0 }, extra: { style: 0, color: 0 } },
  { hat: { style: 1, color: 2 }, ears: { style: 2 }, tunic: { style: 0, color: 3 }, shoes: { style: 2, color: 0 }, extra: { style: 0, color: 0 } },
  { hat: { style: 0, color: 0 }, ears: { style: 0 }, tunic: { style: 0, color: 1 }, shoes: { style: 0, color: 0 }, extra: { style: 0, color: 0 } },
];

/** Saved outfits, with defaults filling anything missing (older saves have no accessory). */
export function loadOutfits(key = OUTFITS_KEY): Outfit[] {
  const saved = load<Outfit[]>(key, []);
  return DEFAULT_OUTFITS.map((d, i) => ({ ...structuredClone(d), ...(saved[i] ?? {}) }));
}

/** The names under the elves, or the family's names from content.json. */
export function loadNames(defaults: string[], key = NAMES_KEY): string[] {
  const saved = load<string[]>(key, []);
  return defaults.map((n, i) => saved[i] || n);
}

/** One family member's sprite: an elf, the kid elf or the pet. */
export const familySprite = (i: number, o: Outfit) => (i === PET ? drawPet(o) : drawElf(i, o, i === KID));
