import { isSoundOn, setSoundOn, onSoundChange, sfx } from './sound';
import { speak, canSpeak } from './speech';
import { h } from './dom';
import { icon, setLabel } from './icons';
import { isMusicOn, onMusicChange, setMusicOn } from './music';

export function soundToggle() {
  const btn = h('button', { class: 'btn tool', type: 'button' });
  const paint = (on: boolean) => {
    setLabel(btn, on ? 'soundOn' : 'soundOff', on ? 'Sound on' : 'Sound off');
    btn.setAttribute('aria-pressed', String(on));
    paintMusic();
  };
  btn.addEventListener('click', () => {
    setSoundOn(!isSoundOn());
    sfx.chime();
  });

  // Music: holiday carols that play while sound is on. Icon only, to keep the header slim.
  const music = h('button', { class: 'btn tool music-btn', type: 'button' }, [icon('note')]);
  function paintMusic() {
    const playing = isMusicOn() && isSoundOn();
    music.setAttribute('aria-pressed', String(playing));
    music.setAttribute('aria-label', playing ? 'Music on' : 'Music off');
    music.title = playing ? 'Music on' : 'Music off';
  }
  music.addEventListener('click', () => {
    if (!isSoundOn()) {
      // Asking for music turns sound on too.
      setMusicOn(true);
      setSoundOn(true);
    } else setMusicOn(!isMusicOn());
  });

  paint(isSoundOn());
  const offSound = onSoundChange(paint);
  const offMusic = onMusicChange(paintMusic);
  const el = h('span', { class: 'sound-tools' }, [music, btn]);
  return {
    el,
    destroy() {
      offSound();
      offMusic();
    },
  };
}

export function readButton(getText: () => string) {
  const btn = h('button', { class: 'btn tool', type: 'button', text: '📖 Read it to me' });
  if (!canSpeak()) btn.hidden = true;
  btn.addEventListener('click', () => speak(getText()));
  return btn;
}

/** A big friendly message that floats up for a moment. */
export function toast(text: string, parent: HTMLElement = document.body) {
  const el = h('div', { class: 'toast', role: 'status', text });
  parent.appendChild(el);
  setTimeout(() => el.classList.add('out'), 2200);
  setTimeout(() => el.remove(), 2800);
}
