import { isSoundOn, setSoundOn, onSoundChange, sfx } from './sound';
import { speak, canSpeak } from './speech';
import { h } from './dom';
import { setLabel } from './icons';

export function soundToggle() {
  const btn = h('button', { class: 'btn tool', type: 'button' });
  const paint = (on: boolean) => {
    setLabel(btn, on ? 'soundOn' : 'soundOff', on ? 'Sound on' : 'Sound off');
    btn.setAttribute('aria-pressed', String(on));
  };
  paint(isSoundOn());
  btn.addEventListener('click', () => {
    setSoundOn(!isSoundOn());
    sfx.chime();
  });
  const off = onSoundChange(paint);
  return { el: btn, destroy: off };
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
