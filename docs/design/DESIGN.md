# Homesworth redesign — design handover

This folder is the source of truth for the redesign. Build it on the `redesign` branch, in small PRs that target `redesign` (not `main`). Nothing merges to `main` until every page is done.

## How to read the design files

`home.html`, `criteria.html`, `results.html` and `how-it-works.html` are exported from a design canvas. They are **reference, not code to copy in**:

- Each one is a single page of markup with inline styles, a `<helmet><style>` block (CSS classes, keyframes, media queries) and a `<script>` block with a `Component` class holding the interaction logic.
- `{{name}}` is a template value computed in the script's `renderVals()`. `<sc-for>` is a loop and `<sc-if>` is a conditional. Treat them as JSX `.map()` and `&&`.
- They depend on a design-tool runtime (`support.js`) that is not in this repo, so they won't run on their own. Read them for exact values and behaviour.

Rebuild everything in the existing stack: React + Vite, **CSS Modules** (no inline styles in the app), React Router, Recharts, lucide-react.

## Design tokens

Put these in one place (e.g. `src/styles/tokens.css` as CSS custom properties) and use them everywhere.

**Fonts** (Google Fonts)
- Headings, card titles, big numbers: **Bricolage Grotesque** 500/600/700
- Body text: **Inter** 400/500/600

**Colours**
| Token | Value | Use |
|---|---|---|
| page | `#FFF9F4` | Page background (warm cream) |
| surface | `#FFFFFF` | Cards |
| tile | `#FFF4EC` | Inner tiles, tab track, empty slider/bar track |
| border | `#F6E6DC` | Card outline (as a 1px box-shadow ring) |
| divider | `#F3DDD0` | Lines inside cards |
| text | `#2A1B24` | Main text |
| text-muted | `#5A4450` | Secondary text |
| text-subtle | `#6E5763` | Labels, captions |
| accent | `#9333EA` | Big numbers, links, selected states |
| accent-hover | `#7E22CE` | Link hover |
| lilac | `#E9D5FF` / `#D8B4FE` / `#C084FC` | Outlines, focus rings, search bar border |
| cta-gradient | `linear-gradient(135deg, #E11D74, #9333EA)` | Primary buttons, step numbers |
| score-gradient | `linear-gradient(150deg, #E11D74 0%, #BE185D 40%, #7E22CE 100%)` | Score card |
| logo-gradient | `linear-gradient(135deg, #FB923C, #EC4899 50%, #7C3AED)` | Logo dot |
| slider-gradient | `linear-gradient(90deg, #F3E8FF, #C084FC 45%, #9333EA)` | Slider fill (fixed across the track) |

**Shape**: cards radius 20px, tiles 12–14px, buttons and inputs fully rounded (999px). Page max width 1280px, 12-column grid, 24px gap.

**Accessibility rules used throughout**
- All text meets 4.5:1 contrast; meaningful shapes 3:1.
- Never rely on colour alone (e.g. score breakdown uses words + arrow shapes).
- Touch targets at least 44px.
- Visible focus: `outline: 3px solid #C084FC`.
- Every animation is switched off under `prefers-reduced-motion: reduce`.

## Pages

### Nav (all pages)
Logo (gradient dot + "Homesworth") links home. Links: "How it works" (and "New search" on results). **Log in is removed**: delete the nav link, the `/login` route and `Login.jsx`.

### Home (`home.html`)
- Hero: eyebrow, H1 "Find your perfect postcode", one-line description.
- Two **equal-width** buttons: **Set your criteria** (primary, gradient, soft pink glow) → `/criteria`; **Search with defaults** (white, lilac border). Stack on screens under 520px.
- Line under them: "Defaults put commute and house prices first, then crime. You can change them any time."
- Clicking Search with defaults swaps both buttons for the **search bar** with an animation: bar grows from ~58% to full width from the centre (border visible throughout), input text fades in, then a single sheen runs across "Score it". Link below: "set your own criteria instead" swaps back.
- **Search bar**: white pill, 2px lilac border, soft pink/purple glow. On focus the whole bar intensifies (deeper border + lilac halo) — no inner outline on the input.
- **Autocomplete** (postcodes.io, as today): suggestions appear *inside the same card* below a divider (the bar grows downward). Max **3** suggestions. Each row: pin icon + postcode with the typed part in bold. Arrow keys move, Enter picks, Escape closes, hover highlights. Use proper combobox/listbox ARIA (see the file).
- Hover: buttons lift 2px; primary glow strengthens.

### Criteria (`criteria.html`)
- Back link, H1 "Set your criteria", description.
- Left (8 cols): one **card per category**, each with an icon tile, name, description and a **slider** (5 steps: Off, Low, Medium, High, Top → values 0–4). No level label beside the slider; `aria-valuetext` gives the level name.
- Slider fill uses the fixed `slider-gradient` across the whole track; moving the thumb reveals more of it. White thumb with purple edge.
- Categories and icons: House prices (house), Commute (briefcase), Getting around (train), Amenities (cart), Schools (graduation cap), Crime (shield).
- Amenities and Schools have a collapsed **"Choose types (n of n)"** toggle that reveals switches (Supermarkets/Gyms; Primary/Secondary/Nursery). Getting around has no toggles.
- Right (4 cols, sticky): **"Your score will focus on"** summary. Categories are grouped under plain-language headings — *Matters most / Very important / Important / A little / Not counted* — as chips (icon + name + percentage). Only non-empty groups show. Updates live; chips pop in when they move group.
- **Search with these weights** turns into the same search bar + autocomplete as Home, with the same animation.
- If every slider is Off: show "Nothing is turned on, so every category will count equally." and score with equal weights.
- Reset to defaults link.
- Defaults: House prices High (3), Commute Top (4), Getting around Medium (2), Amenities Medium (2), Schools Low (1), Crime Medium (2).

### Results (`results.html`)
Grid (12 cols):
1. **House prices** (8 cols, the hero card, pink/purple glow): median price (big, purple), vs UK median, most common type; price trend chart with one line per house type; **Recent sales** list (4); bottom strip: 12-month change, sales in the past year, price range.
2. **Score card** (4 cols, `score-gradient`): ring + number out of 10; breakdown of all six categories rated **Strong / Average / Below average** with up/flat/down arrows ("Not counted" when weight is 0); **Adjust weightings** button.
3. Getting around (bus stop, train station, tram, airport tiles) · Commuting (3 nearest cities, rows stretch to fill) · Schools (sliding-highlight tabs Primary/Secondary/Nursery; panel slides in on change; closest + second closest).
4. Nearby amenities (Supermarkets, Gyms: count + closest + second closest) · Crime (total, most common, trend line vs England & Wales average).

Behaviour:
- **Load animation**: cards fade up with a stagger; ring fills and the score counts up from 0; chart lines draw left to right. Cards lift slightly on hover.
- **Adjust weightings** opens a right-hand drawer with the same sliders. The score (and ring) animate to the new value as you drag. Done / Reset to defaults; clicking the backdrop closes it.
- Inner tiles stretch to the card height (no empty space at the bottom of shorter cards).
- Names get a **fixed two-line space** and are clamped with an ellipsis (full name in `title`).
- On mobile (under 900px) the score card moves to the top.

### How it works (`how-it-works.html`)
Hero, three numbered steps, "How the score adds up" with a worked example, "Where the data comes from" (HM Land Registry, Police UK, OpenStreetMap, postcodes.io) with a coverage note, closing CTA with the same two buttons as Home. Replaces the current page entirely (its old source list was inaccurate).

## Code changes the design implies

- **Criteria shape**: replace `{ housePrices, crimeRate, commuteTime, deprivation }` with the six categories above (0–4 scale). Deprivation is removed everywhere (criteria, scoring, results).
- **Scoring**: overall score = weighted average of available category scores; all weights 0 → equal weights. Getting around, Amenities and Schools need score functions (they don't exist yet).
- **Results needs `setCriteria`** from `App.jsx` so the drawer can change weights; `calculateScores` already re-runs on render, so no refetch or caching is needed.
- **Amenities and schools**: return the two nearest (sort by distance, take two), not just the nearest.
- **School types**: Overpass query needs to distinguish primary / secondary / nursery.
- **House price strip**: 12-month change (already fetched), sales count and price range from the Land Registry response.
- **Crime vs national**: line chart of local monthly totals with an England & Wales reference line (ONS, stored as a constant and refreshed quarterly).
- **Getting around**: nearest bus stop and airport are new Overpass data.

## Sample data in the designs

Real NG6 8JU values: median price, vs UK median, property type, crime total, nearest city, nearest school/supermarket/gym and counts, and the House prices (8.7), Commute (9.2) and Crime (4.6) scores. Everything else (other category scores, recent sales, trend lines, stops, commute distances, second-closest names, the national crime line, price strip figures) is placeholder.

## Suggested PR order

1. Tokens, fonts and the shared nav (remove Log in).
2. Home page incl. search bar animation and autocomplete (make the search bar a reusable component).
3. Criteria page with the new criteria shape (update scoring for the new categories).
4. Results page layout and cards.
5. Results animations + Adjust weightings drawer.
6. How it works page.
