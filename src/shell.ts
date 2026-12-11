import content from './data/content.json';
import { reducedMotion } from './config';
import { loadDay } from './days/registry';
import type { DayContext, DayModule, DayText } from './days/types';
import { h } from './lib/dom';
import { isSoundOn, sfx } from './lib/sound';
import { speak, stopSpeaking } from './lib/speech';
import { isCompleted, markCompleted, markOpened } from './lib/storage';
import { soundToggle } from './lib/ui';
import { pauseMusic } from './lib/music';

// Days that make their own music: the background carols pause there.
const OWN_MUSIC = [8];
import { icon, withIcon } from './lib/icons';

/** Builds the page around a day: title, message, tools, stage, activity card. Returns cleanup. */
export function openDay(root: HTMLElement, day: number): () => void {
  const text = (content.days as Record<string, DayText>)[String(day)];
  markOpened(day);

  const sound = soundToggle();
  pauseMusic(OWN_MUSIC.includes(day));
  const back = h('a', { class: 'btn back', href: '#/' }, withIcon('home', 'Back to House'));
  const stage = h('main', { class: 'stage', id: 'stage' });

  const activityText = h('p', { class: 'activity-text', text: text.activity });
  const card = h('aside', { class: 'activity-card', 'aria-live': 'polite', 'aria-label': "Tonight's family activity" }, [
    h('div', { class: 'activity-star', 'aria-hidden': 'true' }, [icon('star')]),
    h('h2', { text: "Tonight's family activity" }),
    activityText,
  ]);
  const keepPlaying = h('button', { class: 'btn', type: 'button', text: 'Keep playing' });
  card.append(h('div', { class: 'activity-buttons' }, [keepPlaying, h('a', { class: 'btn primary', href: '#/' }, withIcon('home', 'Back to House'))]));
  card.hidden = true;

  const peek = h('button', { class: 'btn peek', type: 'button' }, withIcon('star', 'Activity'));
  peek.setAttribute('aria-label', "Tonight's activity");
  peek.hidden = !isCompleted(day);

  let cardShown = false;
  const showCard = () => {
    card.hidden = false;
    peek.hidden = true;
    requestAnimationFrame(() => card.classList.add('in'));
  };
  const hideCard = () => {
    card.classList.remove('in');
    card.hidden = true;
    peek.hidden = false;
  };
  keepPlaying.addEventListener('click', hideCard);
  peek.addEventListener('click', showCard);

  root.replaceChildren(
    h('div', { class: 'shell' }, [
      h('header', { class: 'shell-bar' }, [
        back,
        h('div', { class: 'shell-title' }, [h('span', { class: 'day-chip', text: `Day ${day}` }), h('h1', { text: text.title })]),
        h('div', { class: 'shell-tools' }, [peek, sound.el]),
      ]),
      h('p', { class: 'shell-message', text: text.message }),
      stage,
      card,
    ]),
  );

  const ctx: DayContext = {
    day,
    text,
    content,
    reducedMotion: reducedMotion(),
    complete() {
      markCompleted(day);
      if (cardShown) return;
      cardShown = true;
      // Let the day's own celebration land first.
      setTimeout(() => {
        if (disposed) return;
        sfx.chime();
        showCard();
      }, 1600);
    },
    say(line: string) {
      if (isSoundOn()) speak(line);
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
    stopSpeaking();
    pauseMusic(false);
    sound.destroy();
    try {
      mod?.unmount();
    } catch (err) {
      console.error(err);
    }
  };
}
