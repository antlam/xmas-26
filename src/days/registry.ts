import type { DayModule } from './types';

type Loader = () => Promise<DayModule>;

// Add each new day here as it is built.
const loaders: Record<number, Loader> = {
  1: () => import('./day01/index.ts'),
  2: () => import('./day02/index.ts'),
  3: () => import('./day03/index.ts'),
  4: () => import('./day04/index.ts'),
  5: () => import('./day05/index.ts'),
  6: () => import('./day06/index.ts'),
  7: () => import('./day07/index.ts'),
  8: () => import('./day08/index.ts'),
  9: () => import('./day09/index.ts'),
  10: () => import('./day10/index.ts'),
  11: () => import('./day11/index.ts'),
  12: () => import('./day12/index.ts'),
};

export async function loadDay(day: number): Promise<DayModule> {
  const loader = loaders[day];
  if (!loader) return (await import('./comingSoon.ts')).comingSoon(day);
  return loader();
}
