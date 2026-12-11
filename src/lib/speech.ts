// "Read it to me" — the browser's built-in speech. Works even with sound off,
// because a grown-up pressed the button on purpose.
let voice: SpeechSynthesisVoice | null = null;

function pickVoice() {
  try {
    const voices = speechSynthesis.getVoices();
    voice =
      voices.find((v) => /en[-_](CA|US|GB)/i.test(v.lang) && /samantha|karen|daniel|google|natural/i.test(v.name)) ??
      voices.find((v) => /^en/i.test(v.lang)) ??
      null;
  } catch {
    voice = null;
  }
}

try {
  pickVoice();
  speechSynthesis.addEventListener('voiceschanged', pickVoice);
} catch {
  /* no speech support */
}

export const canSpeak = () => typeof window !== 'undefined' && 'speechSynthesis' in window;

export function speak(text: string) {
  if (!canSpeak() || !text) return;
  try {
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text.replace(/[\u{1F300}-\u{1FAFF}☀-➿]/gu, ''));
    if (voice) u.voice = voice;
    u.rate = 0.9;
    u.pitch = 1.1;
    speechSynthesis.speak(u);
  } catch {
    /* ignore */
  }
}

export function stopSpeaking() {
  try {
    if (canSpeak()) speechSynthesis.cancel();
  } catch {
    /* ignore */
  }
}
