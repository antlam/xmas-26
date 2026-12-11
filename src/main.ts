import '@fontsource/press-start-2p/latin-400.css';
import '@fontsource/patrick-hand/latin-400.css';
import '@fontsource/nunito/latin-400.css';
import '@fontsource/nunito/latin-700.css';
import '@fontsource/nunito/latin-800.css';
import './styles.css';
import { DAY_COUNT, isUnlocked } from './config';
import { mountHome } from './home';
import { openDay } from './shell';
import { stopSpeaking } from './lib/speech';

const root = document.getElementById('app')!;
let cleanup: (() => void) | null = null;

// Hash routes keep ?preview=all and ?date=... in the URL while moving around.
function route() {
  cleanup?.();
  cleanup = null;
  stopSpeaking();
  window.scrollTo(0, 0);
  const m = /^#\/day\/(\d+)/.exec(location.hash);
  const day = m ? Number(m[1]) : 0;
  if (day >= 1 && day <= DAY_COUNT && isUnlocked(day)) {
    cleanup = openDay(root, day);
  } else {
    if (location.hash && location.hash !== '#/') history.replaceState(null, '', `${location.pathname}${location.search}#/`);
    cleanup = mountHome(root);
  }
}

window.addEventListener('hashchange', route);
route();
