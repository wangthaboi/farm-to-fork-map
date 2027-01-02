---
name: AskKisan
description: A living 3D map of the farm supply chain, with a quiet marketplace around it.
colors:
  ink: "#10291f"
  forest: "#0f4a33"
  leaf: "#2f8f55"
  route: "#ef7a1a"
  ember: "#b4500c"
  clay: "#a8480c"
  sun: "#f6d25b"
  canvas: "#f7faf2"
  background: "#ffffff"
  muted: "#eef4e7"
  muted-foreground: "#3f5c4e"
  accent: "#e2f0d6"
  border: "#d5dfd2"
  input-border: "#b9c9bb"
  placeholder: "#557264"
  mark-caution: "#fbe9bd"
  waiting-stop: "#5f6f65"
  chart-mandi: "#2f8f55"
  chart-wholesale: "#c2570c"
  chart-retail: "#2670a8"
typography:
  display:
    fontFamily: "'Montserrat Variable', 'Arial as Montserrat', Poppins, 'Hind Siliguri', system-ui, sans-serif"
    fontSize: "clamp(2.7rem, 4.6vw, 4.75rem)"
    fontWeight: 700
    lineHeight: 1.04
    letterSpacing: "-0.038em"
  headline:
    fontFamily: "'Montserrat Variable', 'Arial as Montserrat', Poppins, 'Hind Siliguri', system-ui, sans-serif"
    fontSize: "clamp(2rem, 4.2vw, 3.6rem)"
    fontWeight: 700
    lineHeight: 1.06
    letterSpacing: "-0.032em"
  page-title:
    fontFamily: "'Montserrat Variable', 'Arial as Montserrat', Poppins, 'Hind Siliguri', system-ui, sans-serif"
    fontSize: "2.6rem"
    fontWeight: 700
    lineHeight: 1.1
    letterSpacing: "-0.025em"
  title:
    fontFamily: "'Montserrat Variable', 'Arial as Montserrat', Poppins, 'Hind Siliguri', system-ui, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 600
    lineHeight: 1.4
    letterSpacing: "-0.012em"
  figure:
    fontFamily: "'Montserrat Variable', 'Arial as Montserrat', Poppins, 'Hind Siliguri', system-ui, sans-serif"
    fontSize: "2.75rem"
    fontWeight: 700
    lineHeight: 1
    letterSpacing: "-0.025em"
    fontFeature: "tnum"
  body:
    fontFamily: "'Montserrat Variable', 'Arial as Montserrat', Poppins, 'Hind Siliguri', system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.5
  control:
    fontFamily: "'Montserrat Variable', 'Arial as Montserrat', Poppins, 'Hind Siliguri', system-ui, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 600
    lineHeight: 1.25
  small:
    fontFamily: "'Montserrat Variable', 'Arial as Montserrat', Poppins, 'Hind Siliguri', system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.43
  label:
    fontFamily: "'Montserrat Variable', 'Arial as Montserrat', Poppins, 'Hind Siliguri', system-ui, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 600
    lineHeight: 1.33
rounded:
  input: "0.75rem"
  card: "1rem"
  picture: "1.5rem"
  panel: "2rem"
  pill: "9999px"
spacing:
  gutter: "1.25rem"
  gutter-wide: "2rem"
  card: "1.25rem"
  card-wide: "1.75rem"
  stack: "1.75rem"
  section: "5rem"
  section-wide: "7rem"
components:
  button-primary:
    backgroundColor: "{colors.forest}"
    textColor: "{colors.background}"
    typography: "{typography.control}"
    rounded: "{rounded.pill}"
    padding: "10px 24px"
    height: "2.875rem"
  button-quiet:
    backgroundColor: "{colors.muted}"
    textColor: "{colors.ink}"
    typography: "{typography.control}"
    rounded: "{rounded.pill}"
    padding: "10px 24px"
    height: "2.875rem"
  tab:
    textColor: "{colors.muted-foreground}"
    typography: "{typography.control}"
    rounded: "{rounded.pill}"
    padding: "0 16px"
    height: "2.75rem"
  tab-active:
    backgroundColor: "{colors.forest}"
    textColor: "{colors.background}"
  filter:
    backgroundColor: "{colors.muted}"
    textColor: "{colors.ink}"
    typography: "{typography.control}"
    rounded: "{rounded.pill}"
    height: "2.75rem"
  filter-active:
    backgroundColor: "{colors.forest}"
    textColor: "{colors.background}"
  input:
    backgroundColor: "{colors.background}"
    textColor: "{colors.ink}"
    rounded: "{rounded.input}"
    padding: "8px 14px"
    height: "2.875rem"
  card:
    backgroundColor: "{colors.background}"
    rounded: "{rounded.card}"
    padding: "{spacing.card-wide}"
  tag:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.ink}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: "4px 12px"
  mark:
    backgroundColor: "{colors.muted}"
    textColor: "{colors.ink}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: "2px 10px"
  mark-trusted:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.forest}"
  mark-caution:
    backgroundColor: "{colors.mark-caution}"
    textColor: "{colors.ink}"
  route-stop:
    backgroundColor: "{colors.waiting-stop}"
    textColor: "{colors.background}"
    rounded: "{rounded.pill}"
    size: "30px"
  route-stop-reached:
    backgroundColor: "{colors.ember}"
    textColor: "{colors.background}"
---

# Design System: AskKisan

This is the guide for **Green**, the design visitors see unless an administrator changes it. The site also holds a second complete design, **Paper**: see `DESIGN.paper.md`. A new page must work in both.

## Overview

**Creative North Star: "The Living Map"**

The homepage is a 3D model of the real Darjeeling and Kalimpong hills. A visitor turns it by hand, picks a crop, and watches one orange line travel from farm to market along real roads. The words, the search and the example supply chains all sit on that one map. The routes are examples and say so on the map itself.

Everything after the opening is hyper-minimal. Few words, wide space, one font, white surfaces on pale plaster, and gradients that repeat the colours of the land: yellow plains, field green, deep forest. Working pages (marketplace, prices, dashboards, admin) keep the same materials and drop the spectacle: lists with thin rules, plain tables, and almost no motion.

The look is honest by construction. A gap in a supply chain is drawn as a dashed gap, an empty page says what will be there and who can add it, and figures carry their source, date and level of trust beside them.

**Key Characteristics:**
- One interactive 3D terrain, painted by height, carries the offer, the search and the example routes.
- Orange marks the trade route and what is active now.
- Montserrat throughout, with Poppins for Devanagari and Hind Siliguri for Bengali.
- Soft land-coloured gradients on actions, panels and picture grounds; flat colour in the drawn crops.
- Pills for controls, large soft corners for surfaces, thin rules for lists.
- A light and a dark version. Light comes first; the visitor's choice is remembered.

## Colors

The palette is the hills seen from above: plaster ground, forest ink, field greens and sun yellow, with one orange line crossing them.

### Primary
- **Forest** (#0f4a33): The working green. Selected tabs and filters, links, chosen map pins, the visitor's own chat bubble.
- **Leaf** (#2f8f55): Focus outlines and small structural rules. It is not used for body text.
- **Deep gradient** (`linear-gradient(120deg, #0b3a29, #11603f 58%, #26804b)`): The fill of primary buttons, producer pins, bars and the assistant's button and header. The `button-primary` token lists Forest as its flat equivalent.

### Secondary
- **Route Orange** (#ef7a1a): The route line on the map, the road between supply chain stages, order progress, and the dot on something new. It is a line and dot colour, never a ground for white text.
- **Ember** (#b4500c): The same orange made deep enough to carry white numbers and icons. Reached route stops, mapped supply chain stages, finished order steps.
- **Clay** (#a8480c): Orange as text or a small icon on a light ground, such as the stop numbers in the crop dock.

### Tertiary
- **Sun** (#f6d25b): Rating stars, outlines of districts that are lit on the map, and "waiting for approval" notes for producers and the team.
- **Caution** (#fbe9bd): The ground of the "Indicative" and "Estimated" marks only.

### Neutral
- **Ink** (#10291f): All main text. A very dark green, never pure black.
- **Quiet Ink** (#3f5c4e): Secondary text, inactive tabs and captions. **Placeholder** (#557264) is for form hints.
- **Plaster** (#f7faf2): The page ground. **White** (#ffffff) is for the header, cards, inputs and floating map controls.
- **Pale Field** (#eef4e7): Quiet buttons, filters, icon circles, empty cells. **New Leaf** (#e2f0d6): the current menu item, tags and trusted marks.
- **Rule** (#d5dfd2): Lines between rows. **Input Rule** (#b9c9bb): the edge of a form field.

### In the dark
The same hills after sunset: forest night ground, pale words, light-green links. `[data-theme=dark]` in `styles.css` holds every dark value, under the same names as the light ones.
- **Ground** #0d1f17, **surface** #142b20, **quiet button** #1e3c2d, **chosen** #284f37, **rule** #325241.
- **Words** #e8f1e4, **quiet words** #a8bfaf, **links** #a8de94. Buttons are light green (#a9e08f to #6fc27c) with near-black words.
- **Large green areas** stay deep green with white words. The team and the assistant's header take it from `--band`; "How it works" keeps one fixed green in both versions.
- **Caution, waiting for approval and error** keep their meaning on dark grounds: #57471a, #604c14 and #4a1c1c, with pale words.
- **The map** gets evening colours from `frontend/src/map/style.js`, changed in place so that nothing loads again. The route stays #ef7a1a.
- **Cardamom, stems and tea leaves** use lighter reds, browns and greens, because their dark shades vanish at night.

Never write a fixed colour in a page. Use the names, and both versions follow.

### Land gradients
- **Field** (`linear-gradient(150deg, #fbefbf, #dcecab 48%, #a5d98b)`): One feature panel on a page, such as today's weather and prices.
- **Picture ground** (`linear-gradient(160deg, #fbf3d3, #e3efc9 55%, #c5e3a6)`): Behind every drawn crop in the marketplace.
- **Chosen crop** (`linear-gradient(120deg, #fde9ae, #cbe79a)`): The pressed crop button.
- **Terrain by height**: #fbeeb4 plains, #a9da7c foothills, #33985d forest, #1f774f high forest, #bba67d ridge, #ffffff snow, blended smoothly. Water is #8cc9dc and land outside India is pale plaster (#f1f5ea at 80%).

### Charts
Price levels keep their own colours wherever they appear: mandi #2f8f55, wholesale #c2570c, retail #2670a8. Lines are named in a key and, where there is room, at the line's end. Single-measure bars use the deep green gradient; "Buyers want" uses brown (`linear-gradient(90deg, #6b4a2f, #9a7250)`). Month grids use one green in rising strength, with the count printed in each cell.

### Named Rules
**The One Road Rule.** Orange belongs to the trade route and to what is active now. The brown-orange wholesale line is a chart colour of its own, not a second use of Route Orange.

**The Deep Orange Rule.** White text and icons sit on Ember, never on Route Orange.

**The Readable Rule.** Text holds at least 4.5:1 against its ground, including text over gradients and placeholders. This was measured on 20 pages.

## Typography

**Display and Body Font:** Montserrat (variable), one family for everything.
**Devanagari (Hindi, Nepali):** Poppins 400 to 700. **Bengali:** Hind Siliguri 400 to 700.

Montserrat's wide, round letters give the large headings their calm; the scripts beside it were chosen to match its weight. "Arial as Montserrat" in the font list is the visitor's own Arial or Roboto, resized to Montserrat's width so lines do not jump while the font loads. It is a loading stand-in, not a brand font. The map's own place labels are Noto Sans in English, because the map engine cannot join Devanagari or Bengali letters.

### Hierarchy
- **Display** (700, clamp from 2.7rem to 4.75rem, 1.04, -0.038em): The homepage headline only. On phones it runs from 2.25rem at line height 1.
- **Headline** (700, clamp from 2rem to 3.6rem, 1.06, -0.032em): Homepage section headings and the About title.
- **Page title** (700, 2.6rem, 1.1, -0.025em): The one title of a working page. 1.875rem on phones.
- **Title** (600, 1.25rem, -0.012em): Section headings on working pages; 1.5rem for a page's lead section.
- **Figure** (700, 2.75rem, line height 1, tabular numbers): The lead price. The unit follows in 0.875rem.
- **Body** (400, 1rem, 1.5): Reading text, at most 38rem to 42rem wide. Introductory text is 1.125rem.
- **Control** (600, 0.9375rem): Buttons, tabs, filters.
- **Small** (400, 0.875rem): Captions, dates, sources, table cells.
- **Label** (600, 0.75rem): Tags, marks, phone bar. Sentence case, never spaced capitals.

### Named Rules
**The Open Script Rule.** Headings in Hindi, Nepali and Bengali drop negative letter spacing to 0 and open the line height to 1.32. Tight spacing breaks joined letters and clips the marks above and below them.

**The Steady Numbers Rule.** Prices, tables and chart labels use tabular numbers.

## Layout

Content is centred and flush left. Homepage sections use an 80rem container, working pages 72rem, long reading pages 56rem, forms 42rem to 48rem, and the assistant 48rem. Side gutters are 1.25rem on phones and 2rem from 640px.

Homepage sections are separated by space alone: 5rem on phones, 7rem from 640px. Working pages stack at 1.75rem, or 3rem between major parts. Repeating records are rows with a thin rule between them; cards are for a form, an action panel or one lead group.

- **Homepage opening:** From 1024px the map fills the first screen below the header (38rem to 62rem high). The words sit on the left over a plaster fade, and the route is framed to stay clear of the search bar. Below 1024px the words come first and the map follows.
- **Explore:** From 1024px, a 25rem list beside a full-height map. On phones, the map takes 56% of the screen height above the list.
- **Produce grid:** Two columns on phones, three from 640px, four from 1024px.
- **Tables on phones:** Under 768px, comparison tables become one block per row with each value labelled. The month grid moves its row name above the twelve cells.
- **Navigation:** The header is 4.25rem and stays at the top. Under 768px a five-item bar is fixed to the bottom, and filter, tab and crop rows scroll sideways to the screen edge.

Breakpoints in use: 640px, 768px, 1024px, 1280px. The assistant button shows its words from 1500px.

**Very large text:** When the reader's own text size leaves a screen no wider than 18em, the header wraps to two rows and scrolls away with the page, and long words may break. Nothing runs off a 320px screen at 32px text. The width is measured in em, so ordinary phones never match it.

## Elevation & Depth

Depth is quiet and green-tinted. Most of the page is flat on plaster; shadows belong to things that float over a map or hold an action. The terrain is the only truly three-dimensional object.

### Shadow Vocabulary
- **Float** (`0 1px 2px rgb(16 41 31 / .06), 0 14px 40px -14px rgb(16 41 31 / .24)`): Search bar, map controls, menus, crop dock, assistant button, chart tooltip.
- **Card** (`0 1px 2px rgb(16 41 31 / .05), 0 10px 30px -18px rgb(16 41 31 / .2)`): White cards and forms.
- **Wide panel** (`0 1px 2px rgb(16 41 31 / .05), 0 24px 60px -40px rgb(16 41 31 / .35)`): The lead price panel and the people at a supply chain stage.
- **Pin** (`0 4px 14px -3px rgb(16 41 31 / .45)`): Map pins, which must lift off busy ground.
- **Assistant panel** (`0 1px 2px rgb(16 41 31 / .1), 0 30px 80px -20px rgb(16 41 31 / .45)`): The open chat over a page.

### Motion
The homepage map is the one memorable moment: the camera glides to a crop's route (1600ms) and the line draws itself stop by stop (2600ms). Elsewhere, feedback is a press to 0.97 scale (140ms), a colour change (160ms) or a glow (180ms), eased with `cubic-bezier(.23, 1, .32, 1)`. Hover effects run only where there is a real pointer.

On every map, the zoom, 3D and group buttons take 300ms, and a turn or a flight to another place takes 500ms. All of them start in `frontend/src/map/camera.js`, where a second press adds to the first. Turning 3D off tilts the map flat first and then removes the hills. A shared link opens on its place without a flight, and a small map moves (300ms) only when a new point is out of view.

### Named Rules
**The One Moment Rule.** The homepage map is the only showpiece. Dashboards, tables and forms get press and colour feedback and nothing else.

**The Still Map Rule.** With reduced motion on, cameras jump to their place and the route appears already drawn. Everything stays usable.

## Shapes

Controls are full pills. Surfaces have soft corners that grow with their size: inputs 0.75rem, cards and menus 1rem, pictures and people panels 1.5rem, large feature panels 2rem. Icons sit in circles in lists, pins and stages. Chat bubbles tuck one corner in toward the speaker (0.375rem).

Two line languages carry meaning. A solid line is a real road or a mapped link; a dashed line is a gap or a road not yet known. Bars start square at zero and are rounded only at the far end.

**Drawn crops** are the site's pictures until producers add photos: flat colour, one shaded side, thin inner lines, on a 200 by 200 square. A producer's photo replaces the drawing in the same frame. **Icons** are Lucide at a 1.9 stroke, one set and one weight, always paired with words or an accessible name.

**Contour lines** appear once, faint, on the deep green "How it works" band.

## Components

### Buttons
Rounded, calm and heavy enough for a thumb.
- **Primary:** Full pill with the deep gradient, white 600 text, at least 2.875rem high, 10px by 24px padding. Press scales to 0.97.
- **Quiet:** Pale Field with Ink text. For second actions and small tools.
- **Link:** Forest 600 text, never underlined. The plain alternative to a button, for example "Sell Your Produce". Inside a sentence (`link in-text`) it has a faint green ground, so it can be told from the words around it on a phone.
- **Glow:** What you can press gets a faint glow under the cursor, and under a finger while it presses. Boxes get a ring of light, words get light behind them, and drawings glow along their outline. Nothing is underlined, lifted, tilted or enlarged. `styles.css` lists every part under "Glow": add a new control there, and set its own shadow with `--own`, not `box-shadow`.
- **Focus:** 3px Leaf outline with a 2px gap; pale green (#cfe8ae) on dark green grounds. **Disabled:** 55% opacity.

### Tabs and filters
- **Page tabs:** Pills at least 2.75rem high. The open one is Forest with white text; the rest are Quiet Ink. On phones the row scrolls and brings the open tab into view.
- **Filters:** Pale Field pills holding a native select or a switch. A filter that is on turns Forest with white text.
- **Crop buttons:** White pills with the drawn crop beside its name; the chosen one takes the yellow-to-green gradient.

### Tags and marks
- **Tag:** New Leaf pill for a state, such as "Producers can see it".
- **Mark:** A smaller pill that says how far a figure can be trusted. "Latest mandi price" and "Verified" are New Leaf with Forest text; "Indicative" and "Estimated" are pale yellow; "Historical" and "Reported by producers" are Pale Field.

**The Labelled Price Rule.** Every market price is labelled latest, indicative or historical, beside its date and source. A middle price always names the period it covers, such as "Usual price in the past year".

**The Marked Figure Rule.** Verified, estimated and producer-reported figures always carry their mark. A person or group without a check reads "Not verified yet".

### Cards and panels
- **Card:** White, 1rem corners, card shadow, 1.25rem padding (1.75rem from 640px). For forms and action panels.
- **Feature panel:** 2rem corners on a land gradient.
- **Produce tile:** No card box. A square picture with 1.5rem corners, then name, price, quantity and seller on the page ground. Sold-out produce is greyed and says "Sold out".
- **Empty state:** A pale yellow-to-green panel that says what will be here and offers the action to add it.

### Inputs
- White, 0.75rem corners, 1px Input Rule edge, at least 2.875rem high. The label sits above in 0.875rem 500; help sits below in Quiet Ink. Text is 1rem on phones.
- **Search:** A white pill with the float shadow and the action inside its right end. The whole pill takes the focus outline.
- **Messages:** Errors are dark red on pale red with an alert icon; success is Ink on New Leaf with a check icon. Both are announced.

### Navigation
- **Header:** White, full width. The current page is a New Leaf pill. Marketplace opens a small menu, closed by Escape.
- **Phone menu:** Under 768px the header also has a three-line menu button, 2.75rem square, that lists every page. For visitors it also holds Sign in and the languages.
- **Account menu:** The signed-in person's name opens it, closed by Escape or a press beside it: Dashboard (Admin for the team), Account settings, Language, Log out. An orange dot marks news. Under 480px, and from 768px to 1179px, the button shows only the icon and the arrow.
- **Languages:** Four buttons, each in its own script, never in the header itself. Signed-in people find them in the account menu; visitors in the phone menu, the footer, the line on the Map and Assistant pages, and the cookie notice.
- **Phone bar:** Home, Market, Sell (or Request for buyers), Prices, Assistant. The middle action is a deep green circle.
- **Logo:** The owner's own: hills in a speech bubble with a leaf, over the name AskKisan. `frontend/src/components/Logo.jsx` holds it as shapes traced from the owner's picture. 3.25rem high in the header, 5rem in the footer. Keep its layout and proportions. In the dark its deep green (#176337) becomes #cdebb5 and its light green (#65b746) becomes #74c552; the gold stays. The browser tab shows the bubble without the name.
- **Light and dark:** A switch beside the account, with a sun or a moon on its knob. It is there on every screen size.
- **Demonstration banner:** A yellow-to-amber strip under the header whenever demonstration data is on.

### Cookie notice
A white card with 1.5rem corners and a deep shadow, 26rem wide at the bottom left, and above the phone bar on phones. From 1024px it stands over the map on the homepage and the Map page, and on the Assistant page it stands at the top, so the search, the list and the question stay free. On a phone it covers part of the homepage until the visitor answers or scrolls. The page behind it always works. Functional cookies are on and locked; Statistics starts off. The notice rises 16px in 240ms once; with reduced motion it only fades. "Your cookie choices" in the footer opens it again; the Map and Assistant pages have no footer and carry one line with that link and the languages.

**The Ask First Rule.** A new kind of cookie gets its own switch in the notice, starts off, and is set only after the visitor allows it.

### Rows that scroll sideways
The crop dock and the shelf "What do you want to buy?" show every product. The row fades at the side where there is more and stops at whole items. Two arrows stand beside it from 640px; the one that leads nowhere is pale. A product reached with the Tab key moves to the middle. The shelf has two rows and a list of sectors above it. Both come from `frontend/src/components/Sideways.jsx`, and the products from `frontend/src/data/crops.js`.

### Living Map
- Drag to turn and tilt the hills; the page still scrolls normally over them. Zoom, turn and 3D buttons sit top right, each 2.75rem square.
- Crop buttons change the example route. Stops are numbered 30px discs: grey-green while waiting, Ember once reached, with a white name pill beside each. Where a ridge hides the road, it continues as dots.
- The note "Example routes on real roads, not real traders" stays visible.
- A blurred still of the same hills holds the space while the map loads. Small or data-saving phones start flat.
- Producer pins are green, services brown, buyers orange; pins that crowd together become one numbered circle.
- Cluster areas follow the pins: green for farms, brown for processing. A light line lies under the dark edge so the area stands out on green hills. The list beside the map names every cluster.

### Supply chain course
Numbered or icon stops on one road: down the page on phones, across it from 1024px. Mapped stages are Ember on a Route Orange road, the consumer is deep green, and a stage with nobody on the map is a dashed white circle on a dashed road. The same stop-and-road form shows order progress.

### Charts
Thin lines (2.25px), light horizontal rules and named lines. Point at a day, or focus the chart and use the arrow keys, to read exact prices. Bars always print their value and state what they measure. How full a store is uses the same green bar on a grey one, with the free amount in words above it.

### Assistant
On desktop, a deep green round button opens a 26rem panel; on phones it is a page. The visitor's words are a Forest bubble; answers sit plainly on the page as text and ruled lists. A line under the field says answers can be wrong.

## Do's and Don'ts

### Do:
- **Do** keep the 3D map as the homepage itself, with the words, search and example routes on it.
- **Do** keep orange for the trade route and what is active now, with Ember (#b4500c) under white text.
- **Do** label every market price latest, indicative or historical, and name the period of every middle price.
- **Do** mark figures as verified, estimated or reported by producers.
- **Do** label example routes and demonstration data as such, where they appear.
- **Do** make touch targets at least 44px (2.75rem) high and wide.
- **Do** keep text at 4.5:1 or better, and give every control the 3px focus outline.
- **Do** look at every change in light and in dark.
- **Do** test headings in Nepali, Hindi and Bengali as well as English.
- **Do** separate repeated records with thin rules (#d5dfd2) and space.
- **Do** offer a list or words beside every map, and words beside every icon.

### Don't:
- **Don't** put a headline beside a picture of a map. The map is the page.
- **Don't** add a second showpiece animation, or motion on dashboards beyond press and colour feedback.
- **Don't** put white text on Route Orange (#ef7a1a).
- **Don't** reuse the mandi, wholesale and retail line colours for other price levels.
- **Don't** underline anything, or redraw, stretch or recolour the logo beyond its two versions.
- **Don't** treat the resized Arial as a brand font.
- **Don't** tighten letter spacing in Devanagari or Bengali.
- **Don't** draw a missing link as a solid road, or fill an empty place with invented records.
- **Don't** mix another icon set or drawing style with the Lucide icons and flat drawn crops.
