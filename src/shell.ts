import content from './data/content.json';
import { reducedMotion } from './config';
import { loadDay } from './days/registry';
import type { DayContext, DayModule, DayText } from './days/types';
import { h } from './lib/dom';
import { markCompleted, markOpened } from './lib/storage';
import { soundToggle } from './lib/ui';
import { pauseMusic } from './lib/music';

// Days that make their own music: the background carols pause there.
const OWN_MUSIC = [6]; // Jingle Keys
import { withIcon } from './lib/icons';

/** Builds the page around a day: title, tools and stage. Returns cleanup. */
export function openDay(root: HTMLElement, day: number): () => void {
  const text = (content.days as Record<string, DayText>)[String(day)];
  markOpened(day);

  const sound = soundToggle();
  pauseMusic(OWN_MUSIC.includes(day));
  const back = h('a', { class: 'btn back', href: '#/' }, withIcon('home', 'Back to House'));
  const stage = h('main', { class: 'stage', id: 'stage' });

  root.replaceChildren(
    h('div', { class: 'shell' }, [
      h('header', { class: 'shell-bar' }, [
        back,
        h('div', { class: 'shell-title' }, [h('span', { class: 'day-chip', text: `Day ${day}` }), h('h1', { text: text.title })]),
        h('div', { class: 'shell-tools' }, [sound.el]),
      ]),
      stage,
    ]),
  );

  const ctx: DayContext = {
    day,
    text,
    content,
    reducedMotion: reducedMotion(),
    complete() {
      markCompleted(day);
    },
  };

  let mod: DayModule | null = null;
  let disposed = false;
  loadDay(day)
    .then(async (m) => {
      if (disposed) return;
      mod = m;
      await m.mount(stage, ctx);
    })
    .catch((err) => {
      console.error(err);
      stage.replaceChildren(h('p', { class: 'oops', text: 'Oops! This day got tangled in the tinsel. Try going back to the house.' }));
    });

  return () => {
    disposed = true;
    pauseMusic(false);
    sound.destroy();
    try {
      mod?.unmount();
    } catch (err) {
      console.error(err);
    }
  };
}
