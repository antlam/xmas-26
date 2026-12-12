# Twelve Nights of Christmas

A family countdown to Christmas: one new interactive "day" each evening from
Sun Dec 13 to Thu Dec 24 (Christmas Eve), 2026, opened together on a desktop browser (at least
1280px wide).

Live site: https://antlam.github.io/xmas-26/ (not indexed by search engines)

## Privacy (this repo is public)

Anyone can read this repo, so:

- **First names only** in `src/data/content.json`. No surnames, ages, school
  names, addresses, or anything else that identifies us.
- **No family photos** in the repo. Kid's drawings are fine. The one
  exception is Day 11's before-the-renos photos of the house (our choice),
  which are public like the rest of the site. Run each through
  `scripts/prep-photo.swift` first: it removes the GPS location (iPhone
  photos record exactly where they were taken), the camera and the date. No
  faces in them, and no house number.
- The site has `noindex, nofollow` and a `robots.txt` that disallows all
  crawling, but anyone with the link can still open it.
- Everything the family makes (lights, snowman, outfits, scores) is saved
  only in this browser on the computer you use: settings and progress in
  localStorage, keepsake pictures (Days 1, 5, 7, 9) in the browser's
  IndexedDB, because a few paintings would fill localStorage's ~5 MB.
  Nothing is uploaded.

## Run locally

Needs Node 20.19+ (Node 22 or 24 is fine).

```bash
npm install
npm run dev
```

Open http://localhost:5173/xmas-26/ (Vite shows the exact port).

## Preview any day

Days unlock at local midnight: Day N opens on `START_DATE + (N - 1)`, set in
`src/config.ts` (`START_DATE = "2026-12-13"`). To test before then:

- `?preview=all` unlocks every day: http://localhost:5173/xmas-26/?preview=all
- `?date=2026-12-20` pretends it's that date: http://localhost:5173/xmas-26/?date=2026-12-20
- Jump straight to a day with a hash: `?preview=all#/day/3`

Both work on the live site too.

`UNLOCK_ALL` in `src/config.ts` opens every day for everyone (used for
grown-up testing). **Keep it `false` from Sun Dec 13 on.** To reset saved progress, open the browser's
dev tools and clear the site's storage (localStorage keys start with
`xmas26:`; keepsake pictures are in the IndexedDB database `xmas26`).

## Edit the words

All text lives in `src/data/content.json`:

| Key | What it is |
| --- | --- |
| `family.names`, `family.pet` | Names (or initials) of the three of us, and the pet, for Day 1 (Elf Yourselves) |
| `home` | The home-screen title |
| `days."1"` … `days."12"` | Each day's `title` (shown at the top of the day and on its door) |
| `snowmanLines` | Silly things the Day 3 snowman says |
| `reindeerNames`, `reindeerCheers` | Day 4 reindeer names and end-of-game cheers |
| `roomMoments` | Day 11: the family moment shown in each room |
| `spelling` | Day 10 (ages 7–10): word lists under `christmas` and `everyday`, each with `easy` (5–7 letters, ages 7–8; the first letter is shown) and `tricky` (6–11 letters with silent letters and tricky endings, ages 9–10); `roundSize`, `cheers`, `tryAgain` and the `done` line. Each word needs a picture in `src/days/day11/sprites.ts` (others show a present) |
| `holoCards`, `secretCard` | Day 12 trading cards: name, title, stats, flavour text |

## Add art

The house and every sprite load from paths in `src/data/assets.json`. Any file
that's missing falls back to a simple placeholder shape, so drop art in
whenever it's ready.

1. Save the drawing as a **transparent PNG** with the file name below.
2. Put it in `public/assets/`.
3. Commit and push. That's it.

Kid drawings for the retro games (Days 4 and 8) are shrunk to a small pixel
size and drawn with crisp pixels, so bold, chunky drawings work best. Draw
characters **facing right**.

| File | Used for |
| --- | --- |
| `house.svg` | Our house (a drawing based on a photo, with no house number), shown on the home screen, Days 1, 7, 10 and 11. Keep it 1600×1000 (or the same proportions), then move things in `src/data/house.json` to match (see below) |
| `day03-reindeer.png` | Reindeer Catch hero (nose near the top right; adjust `NOSE` in `src/days/day03/index.ts` if it isn't) |
| `day03-carrot.png`, `day03-golden-carrot.png`, `day03-coal.png` | Falling things in Reindeer Catch |
| `day04-gingerbread-house.png` | Gingerbread house to decorate |
| `day05-snowman.png`, `day05-ice.png`, `day05-snowball.png`, `day05-presents.png`, `day05-candy-cane-fence.png` | Snow Day Dash obstacles |
| `day05-cookie.png`, `day05-santa-house.png` | Snow Day Dash collectible and finish line |
| `day12-pack.png` | Foil booster pack |
| `day12-card-1.png`, `day12-card-2.png`, `day12-card-3.png` | Card art for each family member (same order as `holoCards`) |
| `day12-card-secret.png` | The secret "Merry Christmas" card |

To use a different file name or format, change its path in `assets.json`.

### Moving doors, lights and rooms (`src/data/house.json`)

All positions are in the house picture's own pixels (1600×1000):

- `doors`: the 12 things you click on the home screen (`x`, `y`, `w`, `h`): Day 1
  is the present in the yard by the snowman, 2 (Snowball Toss) the left window, 3 the snowman,
  4 the tree, 5 the right window, 6-9 presents on the roof, 10 and 11 presents
  in the yard, and 12 the front door.
- `lightPoints`: the dots for String the Lights (`src/days/day01`, not on any day right now). Keep the `id`s
  stable once lights are saved, or saved strands will lose those points.
- Day 11's scrapbook: one group of polaroids per entry in `rooms`, in that
  order, named by its `label`. Put each group's photos in
  `src/days/day10/photos/<room id>/` (`living-room`, `front-door`,
  `kid-room`), prepared with
  `swift scripts/prep-photo.swift <iPhone photo> <group folder>/1.jpg`. They
  show in file-name order (up to 4 on the page; all of them in the close-up).
  Each group's caption is its `roomMoments` line in `src/data/content.json`;
  to give one photo its own caption, add it to `photoNotes`, keyed
  `"<room id>/<file name>"`. The day is done once every group has been looked
  through, and those groups' windows glow on the home screen.
- `rooms`: also the windows that glow on the home screen (`hit` and
  `windows`: the left window, the front door's glass panel, the right
  window).
- `chimney`: the top of the chimney (not used by any day right now).

## How it's built

- Vite + TypeScript, no UI framework. `npm run build` type-checks and builds to `dist/`.
- `src/main.ts`: hash router (`#/` home, `#/day/N`).
- `src/home.ts`: the house, doors, snowfall, and saved lights/rooms/snowflakes.
- `src/shell.ts`: the page around each day (title, Back button, music and
  sound buttons; sound is off by default).
- `src/lib/flat.ts`: flat pixel-art helpers. Day 3's snowman and snowglobe
  (`src/days/day02/pieces.ts`) and Day 1's elves and pet (`src/days/day06/elf.ts`)
  are drawn in code, one pixel at a time, so they have no image files.
- `src/lib/music.ts`: background songs (Jingle Bells, Good King Wenceslas, Deck
  the Halls, Silent Night, We Wish You a Merry Christmas, all public domain) as
  a chiptune, with a swing feel on the bouncy ones. There are no spoken voices. Plays while sound is
  on and the music button (♪) is on; pauses on Day 6 (Jingle Keys), which makes its own music.
- `src/days/dayNN/index.ts`: each game exports `mount(container, ctx)` and
  `unmount()`. `src/days/registry.ts` says which game opens on which day. The
  folder numbers are the games' original days and no longer match for Days 1-6:
  Day 1 is `day06` (Elf Yourselves), Day 2 is `snowball` (Snowball Toss, which
  uses the Day 1 elves via `src/days/day06/family.ts`; the other games only
  see the elves and names once Save is pressed on Day 1, and changes before
  that are kept as a draft), and `day02`-`day05` are
  Days 3-6, except that Snow Day Dash (`day05`) is Day 8 and Jingle Keys
  (`day08`) is Day 6. Day 10 is `day11` (Spelling Presents) and Day 11 is `day10`
  (Memory Lane, the photo scrapbook). String the Lights (`day01`) is set aside, not on any day. The
  folders and save keys kept their names so nothing saved is lost.
  Days not built yet show a "still being wrapped" placeholder in preview.
- `src/engine/`: shared retro arcade engine for Days 4 and 8
  (fixed-timestep loop, arrows/WASD/Space input, sprite loader, AABB
  collisions, HUD, start and end screens, arcade cabinet frame). The pixel
  font (Press Start 2P, OFL) is bundled from `@fontsource`.
- `src/lib/storage.ts`: every localStorage read/write is wrapped in try/catch.
- `src/lib/gallery.ts`: keepsake pictures (PNG) in IndexedDB, also wrapped.

## Deploy

Every push to `main` builds and deploys to GitHub Pages through
`.github/workflows/deploy.yml`. Watch it under the repo's **Actions** tab;
the site updates a minute or two after the run goes green.

One-time setup (already done): repo **Settings → Pages → Build and
deployment → Source: GitHub Actions**.

If the repo is ever renamed, change `base` in `vite.config.ts` to
`'/<new-name>/'`.
