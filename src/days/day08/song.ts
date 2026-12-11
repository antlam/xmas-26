// Jingle Bells chorus (James Lord Pierpont, 1857, public domain).
// [note, word, starts a new line?, beats until the next note]
type Note = [string, string, boolean, number?];

const line = (notes: string, words: string, beats?: number[]): Note[] =>
  notes.split(' ').map((n, i) => [n, words.split(' ')[i], i === 0, beats?.[i]]);

export const SONG: Note[] = [
  ...line('E5 E5 E5 E5 E5 E5', 'Jin- gle bells, jin- gle bells,', [1, 1, 2, 1, 1, 2]),
  ...line('E5 G5 C5 D5 E5', 'jin- gle all the way!', [1, 1, 1.5, 0.5, 4]),
  ...line('F5 F5 F5 F5 F5 E5 E5 E5 E5', 'Oh what fun it is to ride in a', [1, 1, 1.5, 0.5, 1, 1, 1, 0.5, 0.5]),
  ...line('D5 D5 E5 D5 G5', 'one- horse o- pen sleigh, hey!', [1, 1, 1, 1, 2, 2]),
  ...line('E5 E5 E5 E5 E5 E5', 'Jin- gle bells, jin- gle bells,', [1, 1, 2, 1, 1, 2]),
  ...line('E5 G5 C5 D5 E5', 'jin- gle all the way!', [1, 1, 1.5, 0.5, 4]),
  ...line('F5 F5 F5 F5 F5 E5 E5 E5 E5', 'Oh what fun it is to ride in a', [1, 1, 1.5, 0.5, 1, 1, 1, 0.5, 0.5]),
  ...line('G5 G5 F5 D5 C5', 'one- horse o- pen sleigh!', [1, 1, 1, 1, 4]),
];
