import type { DayModule } from './types';

type Loader = () => Promise<DayModule>;

// Which game opens on which day. Most folder names are the games' first
// numbers (kept so saved progress and file names don't change); Elf Yourselves
// moved to Day 1 so its characters can turn up in later games, and Snowball
// Toss took over Day 2. Snow Day Dash moved to Day 8, and Days 10 and 11
// swapped places too.
const loaders: Record<number, Loader> = {
  1: () => import('./day06/index.ts'), // Elf Yourselves
  2: () => import('./snowball/index.ts'), // Snowball Toss (String the Lights, in day01, is set aside)
  3: () => import('./day02/index.ts'), // Build a Snowman
  4: () => import('./day03/index.ts'), // Reindeer Catch
  5: () => import('./day04/index.ts'), // Gingerbread Icing
  6: () => import('./day08/index.ts'), // Jingle Keys
  7: () => import('./day07/index.ts'), // Northern Lights Painter
  8: () => import('./day05/index.ts'), // Snow Day Dash
  9: () => import('./day09/index.ts'),
  10: () => import('./day11/index.ts'), // Spelling Presents
  11: () => import('./day10/index.ts'), // Light Up the House
  12: () => import('./day12/index.ts'),
};

export async function loadDay(day: number): Promise<DayModule> {
  const loader = loaders[day];
  if (!loader) return (await import('./comingSoon.ts')).comingSoon(day);
  return loader();
}
