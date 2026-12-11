# Twelve Nights of Christmas

A family countdown to Christmas: one new interactive "day" each evening from
Mon Dec 14 to Fri Dec 25, 2026, opened together on a desktop browser (at least
1280px wide). Each day ends with a "Tonight's family activity" card.

Live site: https://antlam.github.io/xmas-26/ (not indexed by search engines)

## Privacy (this repo is public)

Anyone can read this repo, so:

- **First names only** in `src/data/content.json`. No surnames, ages, school
  names, addresses, or anything else that identifies us.
- **No family photos** in the repo. Kid's drawings are fine.
- The site has `noindex, nofollow` and a `robots.txt` that disallows all
  crawling, but anyone with the link can still open it.
- Everything the family makes (lights, snowman, outfits, scores) is saved
  only in this browser on the computer you use: settings and progress in
  localStorage, keepsake pictures (Days 4, 6, 7, 9) in the browser's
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
`src/config.ts` (`START_DATE = "2026-12-14"`). To test before then:

- `?preview=all` unlocks every day: http://localhost:5173/xmas-26/?preview=all
- `?date=2026-12-20` pretends it's that date: http://localhost:5173/xmas-26/?date=2026-12-20
- Jump straight to a day with a hash: `?preview=all#/day/3`

Both work on the live site too.

`UNLOCK_ALL` in `src/config.ts` opens every day for everyone (used for
grown-up testing). **Set it to `false` before Mon Dec 14.** To reset saved progress, open the browser's
dev tools and clear the site's storage (localStorage keys start with
`xmas26:`; keepsake pictures are in the IndexedDB database `xmas26`).

## Edit the words

All text lives in `src/data/content.json`:

| Key | What it is |
| --- | --- |
| `family.names`, `family.pet` | Names (or initials) of the three of us, and the pet, for Day 6 |
| `home` | Home-screen headline messages |
| `days."1"` … `days."12"` | Each day's `title`, `message` (shown at the top) and `activity` ("Tonight's family activity") |
| `snowmanLines` | Silly things the Day 2 snowman says |
| `reindeerNames`, `reindeerCheers` | Day 3 reindeer names and end-of-game cheers |
| `roomMoments` | Day 10: the family moment shown in each room |
| `spelling` | Day 11 (ages 7–10): word lists under `christmas` and `everyday`, each with `easy` (5–7 letters, ages 7–8; the first letter is shown) and `tricky` (6–11 letters with silent letters and tricky endings, ages 9–10); `roundSize`, `cheers`, `tryAgain` and the `done` line. Each word needs a picture in `src/days/day11/sprites.ts` (others show a present) |
| `holoCards`, `secretCard` | Day 12 trading cards: name, title, stats, flavour text |

## Add art

The house and every sprite load from paths in `src/data/assets.json`. Any file
that's missing falls back to a simple placeholder shape, so drop art in
whenever it's ready.

1. Save the drawing as a **transparent PNG** with the file name below.
2. Put it in `public/assets/`.
3. Commit and push. That's it.

Kid drawings for the retro games (Days 3, 5, 11) are shrunk to a small pixel
size and drawn with crisp pixels, so bold, chunky drawings work best. Draw
characters **facing right**.

| File | Used for |
| --- | --- |
| `house.svg` | Our house (a drawing based on a photo, with no house number), shown on the home screen, Days 1, 7, 10 and 11. Keep it 1600×1000 (or the same proportions), then move things in `src/data/house.json` to match (see below) |
| `day02-ball-bottom.png`, `day02-ball-middle.png`, `day02-head.png` | Snowman body and head (head can include a face) |
| `day02-hat.png`, `day02-scarf.png`, `day02-carrot.png`, `day02-button.png` | Snowman accessories (carrot points right) |
| `day03-reindeer.png` | Reindeer Catch hero (nose near the top right; adjust `NOSE` in `src/days/day03/index.ts` if it isn't) |
| `day03-carrot.png`, `day03-golden-carrot.png`, `day03-coal.png` | Falling things in Reindeer Catch |
| `day04-gingerbread-house.png` | Gingerbread house to decorate |
| `day05-hero.png` | Snow Day Dash main character |
| `day05-snowman.png`, `day05-ice.png`, `day05-snowball.png`, `day05-presents.png`, `day05-candy-cane-fence.png` | Snow Day Dash obstacles |
| `day05-cookie.png`, `day05-santa-house.png` | Snow Day Dash collectible and finish line |
| `day06-face-1.png`, `day06-face-2.png`, `day06-face-3.png` | Faces for the three elves, in the same order as `family.names` (cropped to a circle, so draw the face filling a square) |
| `day12-pack.png` | Foil booster pack |
| `day12-card-1.png`, `day12-card-2.png`, `day12-card-3.png` | Card art for each family member (same order as `holoCards`) |
| `day12-card-secret.png` | The secret "Merry Christmas" card |

To use a different file name or format, change its path in `assets.json`.

### Moving doors, lights and rooms (`src/data/house.json`)

All positions are in the house picture's own pixels (1600×1000):

- `doors`: the 12 things you click on the home screen (`x`, `y`, `w`, `h`): Day 1
  is the left window, 2 the snowman, 3 the tree, 4 the right window, 5 and 7-9
  presents on the roof, 6, 10 and 11 presents in the yard, and 12 the front door.
- `lightPoints`: the dots you click on Day 1 to hang lights. Keep the `id`s
  stable once lights are saved, or saved strands will lose those points.
- `rooms`: Day 10's rooms; `hit` is the clickable area and `windows` are the
  panes that glow when the room is lit.
- `chimney`: the top of the chimney (not used by any day right now).

## How it's built

- Vite + TypeScript, no UI framework. `npm run build` type-checks and builds to `dist/`.
- `src/main.ts`: hash router (`#/` home, `#/day/N`).
- `src/home.ts`: the house, doors, snowfall, and saved lights/rooms/snowflakes.
- `src/shell.ts`: the page around each day (title, message, Back to House,
  sound toggle (off by default), activity card).
- `src/lib/music.ts`: background songs (Jingle Bells, Good King Wenceslas, Deck
  the Halls, Silent Night, We Wish You a Merry Christmas, all public domain) as
  a chiptune, with a swing feel on the bouncy ones. There are no spoken voices. Plays while sound is
  on and the music button (♪) is on; pauses on Day 8, which makes its own music.
- `src/days/dayNN/index.ts`: each day exports `mount(container, ctx)` and
  `unmount()`. Register new days in `src/days/registry.ts`; days not built yet
  show a "still being wrapped" placeholder in preview.
- `src/engine/`: shared retro arcade engine for Days 3, 5 and 11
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
