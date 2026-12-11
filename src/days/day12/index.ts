import type { DayContext } from '../types';
import { assetUrl } from '../../lib/assets';
import { fitBox, h } from '../../lib/dom';
import { listGallery } from '../../lib/gallery';
import { sfx } from '../../lib/sound';
import { load, save } from '../../lib/storage';
import { toast } from '../../lib/ui';
import { makeZip } from '../../lib/zip';
import './day12.css';
import { setLabel, withIcon } from '../../lib/icons';

const OPENED = 'day12.opened';
const KEEPSAKE_DAYS: Record<number, string> = { 4: 'Gingerbread', 6: 'Elves', 7: 'Northern Lights', 9: 'Snowflake' };
const TYPE_ICON: Record<string, string> = { Hug: '🤗', Silly: '🤪', Magic: '✨' };

let cleanup: (() => void) | null = null;

export function mount(container: HTMLElement, ctx: DayContext) {
  const fit = fitBox(container, 1200, 660);
  const box = fit.box;
  box.classList.add('day12');
  const urls: string[] = [];
  const timers: number[] = [];
  const later = (ms: number, fn: () => void) => timers.push(window.setTimeout(fn, ms));
  const reduced = ctx.reducedMotion;

  // ---------- 1. The pack ----------
  function showPack() {
    const packArt = assetUrl('day12-pack');
    const strip = h('div', { class: 'pack-strip' }, [h('span', { text: 'TEAR HERE ✂' })]);
    const face = h('div', { class: 'pack-face' }, [
      h('div', { class: 'pack-brand', text: 'Twelve Nights' }),
      h('div', { class: 'pack-title', text: 'Holiday Pack' }),
      h('div', { class: 'pack-star', text: '★' }),
      h('div', { class: 'pack-count', text: '4 shiny cards inside!' }),
    ]);
    if (packArt) {
      const img = h('img', { class: 'pack-art', src: packArt, alt: '' });
      img.addEventListener('error', () => img.remove());
      face.prepend(img);
    }
    const pack = h('div', { class: 'pack', role: 'button', tabindex: '0', 'aria-label': 'The holiday pack. Drag across the top to tear it open, or press Enter.' }, [strip, face]);
    const hint = h('div', { class: 'pack-hint' }, [h('span', { class: 'hand', text: '👆' }), h('span', { text: 'Drag across the top to tear it open!' })]);
    const skip = h('button', { class: 'btn', type: 'button', }, withIcon('picture', 'Skip to our pictures'));
    skip.hidden = !load<boolean>(OPENED, false);
    skip.addEventListener('click', () => showGallery());
    box.replaceChildren(h('div', { class: 'pack-stage' }, [pack, hint]), h('div', { class: 'day12-corner' }, [skip]));

    let tearing = false;
    let progress = 0;
    const setTear = (p: number) => {
      if (p <= progress) return;
      if (Math.floor(p * 8) > Math.floor(progress * 8)) sfx.plink(Math.floor(p * 6));
      progress = p;
      strip.style.setProperty('--tear', String(progress));
      if (progress >= 0.85) torn();
    };
    const fromEvent = (e: PointerEvent) => {
      const r = pack.getBoundingClientRect();
      return Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
    };
    pack.addEventListener('pointerdown', (e) => {
      tearing = true;
      pack.setPointerCapture(e.pointerId);
      hint.classList.add('gone');
    });
    pack.addEventListener('pointermove', (e) => {
      if (tearing) setTear(fromEvent(e));
    });
    pack.addEventListener('pointerup', () => (tearing = false));
    pack.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      e.preventDefault();
      hint.classList.add('gone');
      setTear(Math.min(1, progress + 0.3));
    });

    let done = false;
    function torn() {
      if (done) return;
      done = true;
      save(OPENED, true);
      sfx.bonus();
      pack.classList.add('torn');
      later(reduced ? 100 : 900, showCards);
    }
    pack.focus();
  }

  // ---------- 2. The cards ----------
  function cardFront(i: number) {
    const c = ctx.content.holoCards[i];
    const art = assetUrl(`day12-card-${i + 1}`);
    const portrait = h('div', { class: 'card-art' }, [h('span', { class: 'card-initial', text: c.name[0] })]);
    if (art) {
      const img = h('img', { src: art, alt: '' });
      img.addEventListener('error', () => img.remove());
      portrait.append(img);
    }
    return h('div', { class: 'card-face card-front' }, [
      h('div', { class: 'card-head' }, [h('span', { class: 'card-name', text: c.name }), h('span', { class: 'card-hp', text: `HP ${c.hp}` })]),
      portrait,
      h('div', { class: 'card-title', text: `${TYPE_ICON[c.type] ?? '⭐'} ${c.title} · ${c.type} type` }),
      h(
        'div',
        { class: 'card-moves' },
        c.moves.map((m) => h('div', { class: 'card-move' }, [h('span', { text: m.name }), h('b', { text: String(m.power) })])),
      ),
      h('div', { class: 'card-flavor', text: c.flavor }),
      h('div', { class: 'holo', 'aria-hidden': 'true' }),
    ]);
  }

  function secretFront() {
    const s = ctx.content.secretCard;
    const art = assetUrl('day12-card-secret');
    const portrait = h('div', { class: 'card-art secret-art' }, [h('span', { class: 'secret-tree', text: '🎄' })]);
    if (art) {
      const img = h('img', { src: art, alt: '' });
      img.addEventListener('error', () => img.remove());
      portrait.append(img);
    }
    return h('div', { class: 'card-face card-front secret-front' }, [
      h('div', { class: 'card-head' }, [h('span', { class: 'card-name', text: s.name }), h('span', { class: 'card-hp', text: '★★★' })]),
      portrait,
      h('div', { class: 'card-title', text: `✨ ${s.title} ✨` }),
      h('div', { class: 'card-flavor big', text: s.flavor }),
      h('div', { class: 'holo', 'aria-hidden': 'true' }),
    ]);
  }

  function makeCard(front: HTMLElement, label: string, secret = false) {
    const back = h('div', { class: `card-face card-back${secret ? ' secret-back' : ''}` }, [h('span', { text: secret ? '?' : '★' })]);
    const inner = h('div', { class: 'card-inner' }, [back, front]);
    const card = h('button', { class: `holo-card${secret ? ' secret' : ''}`, type: 'button', 'aria-label': `${label}. Click to flip it over.` }, [inner]);
    // Mouse-following tilt and holo shine.
    card.addEventListener('pointermove', (e) => {
      const r = card.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width;
      const y = (e.clientY - r.top) / r.height;
      card.style.setProperty('--mx', `${x * 100}%`);
      card.style.setProperty('--my', `${y * 100}%`);
      card.style.setProperty('--px', `${50 + (x - 0.5) * 80}%`);
      card.style.setProperty('--py', `${50 + (y - 0.5) * 80}%`);
      if (!reduced) {
        card.style.setProperty('--rx', `${(0.5 - y) * 18}deg`);
        card.style.setProperty('--ry', `${(x - 0.5) * 22}deg`);
      }
    });
    card.addEventListener('pointerleave', () => {
      card.style.setProperty('--rx', '0deg');
      card.style.setProperty('--ry', '0deg');
    });
    return card;
  }

  function showCards() {
    const row = h('div', { class: 'card-row' });
    const msg = h('div', { class: 'cards-msg', text: 'Click a card to flip it over!' });
    const toGallery = h('button', { class: 'btn primary big', type: 'button', }, withIcon('picture', 'See all our pictures'));
    toGallery.hidden = true;
    toGallery.addEventListener('click', () => showGallery());
    box.replaceChildren(msg, row, h('div', { class: 'day12-bottom' }, [toGallery]));

    const flipped = new Set<number>();
    const names = ctx.content.holoCards.map((c) => c.name);
    ctx.content.holoCards.forEach((c, i) => {
      const card = makeCard(cardFront(i), `${c.name}'s card`);
      card.style.setProperty('--i', String(i));
      card.addEventListener('click', () => {
        if (flipped.has(i)) return;
        flipped.add(i);
        card.classList.add('flipped');
        sfx.chime();
        ctx.say(`${c.name}! ${c.title}. ${c.flavor}`);
        if (flipped.size === names.length) later(1300, dealSecret);
      });
      row.append(card);
    });

    function dealSecret() {
      msg.textContent = 'Wait… there’s one more card! 🤫';
      sfx.bonus();
      const card = makeCard(secretFront(), 'A secret card', true);
      card.style.setProperty('--i', '3');
      card.addEventListener('click', () => {
        if (card.classList.contains('flipped')) return;
        card.classList.add('flipped');
        sfx.win();
        sparkle();
        msg.textContent = 'Merry Christmas! 🎄';
        ctx.say(`Merry Christmas! ${ctx.content.secretCard.flavor}`);
        toGallery.hidden = false;
        ctx.complete();
      });
      row.append(card);
    }
  }

  function sparkle() {
    if (reduced) return;
    const layer = h('div', { class: 'sparkles', 'aria-hidden': 'true' });
    for (let i = 0; i < 40; i++) {
      const s = h('span', { text: ['✦', '★', '❄', '✧'][i % 4] });
      s.style.left = `${Math.random() * 100}%`;
      s.style.animationDelay = `${Math.random() * 0.8}s`;
      s.style.color = ['#edc76a', '#f6eedd', '#f3c9c0', '#9cbf8a'][i % 4];
      layer.append(s);
    }
    box.append(layer);
    later(3500, () => layer.remove());
  }

  // ---------- 3. The gallery ----------
  async function showGallery() {
    sfx.click();
    const grid = h('div', { class: 'gallery-grid' });
    const download = h('button', { class: 'btn primary', type: 'button', }, withIcon('download', 'Download all'));
    const back = h('button', { class: 'btn', type: 'button', }, withIcon('gift', 'Open the pack again'));
    back.addEventListener('click', () => (sfx.click(), showPack()));
    box.replaceChildren(
      h('div', { class: 'gallery-head' }, [h('h2', { text: 'Our Christmas pictures' }), h('div', { class: 'tool-row' }, [back, download])]),
      grid,
    );
    const items = (await listGallery()).filter((it) => it.day in KEEPSAKE_DAYS);
    if (!box.isConnected) return;
    download.disabled = items.length === 0;
    if (!items.length) {
      grid.append(h('p', { class: 'gallery-empty', text: 'No pictures yet! Make some on Days 4, 6, 7 and 9, and they will all be here.' }));
      return;
    }
    for (const it of items) {
      const url = URL.createObjectURL(it.blob);
      urls.push(url);
      const a = h('a', { class: 'gallery-item', href: url, download: fileName(it.day, it.title, items.indexOf(it)), title: 'Download this picture' }, [
        h('img', { src: url, alt: it.title }),
        h('span', { text: `Day ${it.day} · ${it.title}` }),
      ]);
      grid.append(a);
    }
    download.addEventListener('click', async () => {
      download.disabled = true;
      setLabel(download, 'wait', 'Packing…');
      try {
        const zip = await makeZip(items.map((it, i) => ({ name: fileName(it.day, it.title, i), blob: it.blob })));
        const url = URL.createObjectURL(zip);
        urls.push(url);
        h('a', { href: url, download: 'twelve-nights-pictures.zip' }).click();
        sfx.win();
        toast('All our pictures are downloading! 🎉', box);
      } catch {
        toast('Hmm, that did not work. Try one picture at a time.', box);
      }
      download.disabled = false;
      setLabel(download, 'download', 'Download all');
    });
  }

  function fileName(day: number, title: string, i: number) {
    const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'picture';
    return `day${String(day).padStart(2, '0')}-${slug}-${i + 1}.png`;
  }

  showPack();
  cleanup = () => {
    timers.forEach(clearTimeout);
    urls.forEach((u) => URL.revokeObjectURL(u));
    fit.destroy();
  };
}

export function unmount() {
  cleanup?.();
  cleanup = null;
}
