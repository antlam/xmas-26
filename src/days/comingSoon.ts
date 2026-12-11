import type { DayModule } from './types';

// Shown only in preview for days that are still being built.
export function comingSoon(day: number): DayModule {
  return {
    mount(container) {
      container.innerHTML = `
        <div class="coming-soon">
          <div class="coming-soon-gift" aria-hidden="true">🎁</div>
          <p>Day ${day} is still being wrapped by the elves!</p>
        </div>`;
    },
    unmount() {},
  };
}
