import type { DayModule } from './types';

type Loader = () => Promise<DayModule>;

// Add each new day here as it is built.
const loaders: Record<number, Loader> = {};

export async function loadDay(day: number): Promise<DayModule> {
  const loader = loaders[day];
  if (!loader) return (await import('./comingSoon.ts')).comingSoon(day);
  return loader();
}
