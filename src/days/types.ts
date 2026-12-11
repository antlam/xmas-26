import type contentJson from '../data/content.json';

export type Content = typeof contentJson;

export interface DayText {
  title: string;
  message: string;
  activity: string;
}

export interface DayContext {
  day: number;
  text: DayText;
  content: Content;
  /** Call when the main interaction is finished: shows "Tonight's family activity". */
  complete(): void;
  /** Speaks a line aloud, but only when sound is on. */
  say(text: string): void;
  reducedMotion: boolean;
}

/** Every day lives in src/days/dayNN/index.ts and exports mount + unmount. */
export interface DayModule {
  mount(container: HTMLElement, ctx: DayContext): void | Promise<void>;
  unmount(): void;
}
