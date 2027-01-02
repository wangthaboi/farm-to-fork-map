---
name: AskKisan, Paper
description: The second saved design. A field notebook in ink on warm paper, around the same green 3D map.
colors:
  ink: "#1a1a1a"
  paper: "#f9f8f6"
  plate: "#eae6df"
  rule: "#d1cdc7"
  quiet: "#57524a"
  field: "#fdfcfa"
  error: "#991b1b"
  notice: "#b3352b"
  route: "#b4500c"
typography:
  display: { fontFamily: "Montserrat Variable", fontWeight: 600, letterSpacing: "-0.034em" }
rounded:
  all: "0"
---

# Design System: AskKisan, Paper

The site has two complete designs. **Green** is the normal one and `DESIGN.md` is its guide. This file covers **Paper**.
An administrator picks one in Admin > Settings > Design. The choice is the `look` row in the settings table; with no row, the site is Green.

## Overview

A field notebook: ink lines, warm paper, and coloured-pencil drawings of the crops. The paper stays quiet so that the crops carry the colour.
The owner approved it on 25 December 2026. The pencil drawings, the dark version and the glow came on 26 December 2026.

## Rules

- **The map stays green.** `.opening` and `.live-map` keep Green's values, with their search bar and green button.
- **Ink for actions.** Buttons, links and open tabs are ink everywhere else. An open tab or page has a filled plate and bold words. Nothing is underlined.
- **Orange means a route.** Use it only for a supply chain's road or an order's progress.
- **Red means an error, a deletion or something new to read.**
- **Lines, not boxes.** 1px ink between sections, 1px `rule` between rows. Something to fill in has a box; something to read has a line above it.
- **Square corners, no gradients, no shadow except the glow.** Only a stop on a route and the small dot for news are round.
- **Uneven columns on the homepage, an even grid in the Marketplace**, because buyers compare there.
- **Charts keep their three line colours.** They were checked for colour-blind readers.
- **The bar for how full a store is** is ink on a grey rule, with square ends.
- **The shelf of products** stands on ruled lines and scrolls sideways. The first drawing is a large study as tall as the two rows beside it.
- **Words are the same in both designs.** Never write a phrase for one design only.
- **A producer's photo replaces the drawing**, in the same frame.

## Light and dark

- The same notebook at night: charcoal paper (#1d1b18), chalk words and lines (#ece7dd, #b8b1a5), and plates a little lighter than the page (#2d2a25). `[data-look=paper][data-theme=dark]` in `paper.css` holds every dark value, under the same names as the light ones.
- Buttons turn from ink to chalk, with dark words on them.
- The drawings are the same files in both. They have no background, so they lie on either paper.
- Paper's glow is a soft gold: `--glow`, `--halo` and `--outline`. How the glow works is in `DESIGN.md`.

## Drawings

- They look like coloured pencil. The owner's own example, an orange, set the style on 26 December 2026.
- `frontend/drawings` makes them: `engine/light.mjs` lights a solid shape, then `engine/strokes.mjs` lays about 100,000 pencil strokes along its form. No picture generator and no photo is part of them.
- **No black outlines.** An edge is a darker version of the thing's own colour. Shadows on the ground are loose hatching.
- Colour is lively and natural. Every crop shows its true colour, such as the orange inside of turmeric or the russet husk of dried large cardamom.
- To change one: edit its file in `drawings/subjects`, run `node drawings/try.mjs orange` in `frontend` and look at `drawings/work/orange.png`, then run `npm run draw -- orange`. The `work` and `out` folders may be deleted at any time. Never edit the webp files.
- Each crop has a large drawing in three sizes (360, 640 and 1000 wide) and a simpler `-small` one for rows and buttons. Vegetables and the cut cardamom have only the large one, so use them with `big`. The browser picks the size. Keep the 640 size at 60 KB or less, because phones use it.
- The paper grain is one small picture for each mode, `grain.webp` and `grain-dark.webp`. A live SVG filter made every page slower to draw.

## Motion

Nothing grows, lifts or draws itself. What you can press glows, in 180 ms.

## Where it is

| Part | Place |
| --- | --- |
| Styles, all under `[data-look=paper]` | `frontend/src/looks/paper/paper.css` |
| Homepage below the map | `frontend/src/looks/paper/home.jsx` (Green: `looks/green/home.jsx`) |
| Data both homepages use | `frontend/src/looks/home.jsx` |
| Which design is on, and previews | `frontend/src/look.js` |
| Colours and corners both designs set | the `--c-*` and `--r-*` values in `frontend/src/styles.css` |

A new page or component must work in both designs. Use the shared classes and colour names, then look at it with `?look=paper` and `?look=green`.
