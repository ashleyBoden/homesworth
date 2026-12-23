# Homesworth mobile pass — design handover

Builds on `docs/design/desktop/DESIGN.md` (same tokens, fonts, colours and accessibility rules). The four files in this folder are the mobile designs at 390px wide. Read them the same way as the desktop files: reference for exact values and behaviour, not code to paste in.

Work on a `mobile-redesign` branch off `main`. Each step below is its own branch and PR **into `mobile-redesign`**. Merge `mobile-redesign` into `main` once every page is done.

## Breakpoint

Mobile layout applies below **900px** (the existing breakpoint). Everything must also work at **375 × 667** (iPhone SE).

## Shared across mobile pages

- **Header**: logo + "How it works" text link. No hamburger menu.
- **Back arrow** (44px circle) beside page titles where there's somewhere to go back to.
- **Sticky bottom bar** (Criteria and Results): white, top border and soft shadow. Must add `env(safe-area-inset-bottom)` padding so buttons sit above the iPhone home indicator. Page content needs bottom padding so the bar never covers the last item.
- **Bottom panels** (Criteria summary, Results adjust): slide up from just above the bar; the bar's button toggles them open/closed (chevron flips); tapping the dimmed page also closes. While open, the page behind must not scroll, and the browser/OS back gesture should close the panel rather than leave the page.
- **Animations** match desktop: cards fade up with a stagger, chart lines draw in, score ring fills and counts up, the search bar grows from ~58% width with text fade and a sheen on "Score it". All disabled under `prefers-reduced-motion`.
- **Inputs** use 16px text (prevents iOS zoom on focus).
- **Tap targets** at least 44px.

## Level bar (replaces sliders — desktop too)

The slider is replaced everywhere by a **tap-to-set level bar**: five segments (Off, Low, Medium, High, Top), each a 44px-tall tap target with a thin 10px bar inside. Segments fill up to the chosen level in shades of the main purple (`#E9D5FF`, `#C084FC`, `#A855F7`, `#9333EA`; Off shows one grey `#BFB2AB` segment). The chosen segment gets a ring.

- Semantics: `role="radiogroup"` labelled by the category name, each segment `role="radio"` with `aria-checked` and `aria-label` set to the level name. **Arrow keys move between levels** (standard radio-group keyboard pattern).
- Mobile: the chosen level name shows next to the category name; no labels under the segments.
- **Desktop**: use the same component; there's room to keep the five level names underneath each bar.

## Home (`home.html`)

- Same content as desktop; buttons stacked full width.
- Tapping **Search with defaults** turns the buttons into the search bar in place (same animation as desktop).
- **Keyboard**: when the search input is focused, scroll once so the top of the bar sits 96px below the top of the visible screen (allowing for `visualViewport.offsetTop`). Suggestions open below it. Don't position against the keyboard: Safari's address bar and autofill strip sit on top of it and aren't reliably part of `visualViewport`. While the search is open the page gets bottom padding of one viewport height so that scroll is always possible. Nothing else moves the page: not the keyboard, not suggestions appearing or going.
- Back gesture while searching returns to the two buttons. Tapping elsewhere dismisses the keyboard but keeps the search bar.

## Criteria (`criteria.html`)

- Compact category cards: icon, name, chosen level, level bar. No descriptions. "Choose types" toggles remain for Amenities and Schools.
- Title row: back arrow + "Set your criteria". No intro sentence.
- **Bottom bar**: "Summary ⌃" (toggles the grouped summary panel, same grouping as desktop) and **Search**.
- **Search**: opens the search bar 96px below the top of the visible screen, as on Home; suggestions open below it. Tapping anywhere outside closes search but **keeps the typed text** (the Search button then shows it, e.g. "Search NG6 8J"). "Back to my criteria" closes and clears.
- All levels Off: summary groups everything as "Counted equally".

## Results (`results.html`)

- Title row: back arrow (new search) + postcode with the area name on the same line (smaller grey text, top-aligned, ellipsis if long).
- **Score card**: compact gradient card, 112px ring + "Based on your weightings. Strongest on {category}." Breakdown behind **See breakdown** (expands in place).
- **House prices**: median, vs UK median + most common type side by side; trend chart (see below); three stats in equal columns aligned left / centre / right; **Recent sales** collapsed by default.
- **Getting around, Schools**: compact rows (label + name left, distance right, aligned to the last line of the name). Names: two lines max then ellipsis, line-height 1.3.
- **Schools shows only the closest place on mobile** (desktop keeps closest + second closest).
- **Amenities**: one row per type (type, closest place, distance, chevron). Tapping a row opens it to show up to three more places with a faint line between them, then the count ("5 supermarkets within 1 km"). One row open at a time; no chevron or button when there's nothing more to show. Long names wrap in full.
- **Amenities further out**: a type with none within 1 km is searched for up to 5 km (on desktop, a type with fewer than two). The row says "Searching further out…", then shows the place, "None within 5 km", or "Couldn't load gyms" with **Try again**.
- Schools tabs keep the sliding highlight.
- **Bottom bar**: "Adjust weightings ⌃" + a gradient pill showing the live score. The adjust panel uses level bars; the score (ring, number and pill) animates as levels change.

### Price trend chart (desktop too)

- Show every property type that passes the reliability rule (enough sales per year, enough years). Hide the rest silently.
- **Label each line at its end** inside the chart ("**Semi** £150k"), nudging labels apart when line ends are close. No separate key.
- Type buttons under the chart **highlight** a line (thicker, others fade to ~20%); tapping again shows all. Nothing is hidden by default.
- **Desktop**: adopt the same end labels and highlight behaviour, dropping the key underneath.

## Formatting rules

- **Price ranges** and other compact prices: under £1m as `£95k`; £1m and over with one decimal, `£2.4m`. If a range still doesn't fit its column, reduce the font size one step rather than wrapping.
- **Crime "Most common"** can wrap to two lines (e.g. "Anti-social behaviour"); never truncate it.
- Long area names next to the postcode: one line with ellipsis.

## Testing

Add Playwright (dev dependency) with a script that, for every page at **375×667**, **390×844** (iPhone) and **412×915** (Android):

- saves screenshots,
- fails if the page scrolls horizontally,
- fails if any button or link is smaller than 44px,
- fails if any input's text is under 16px.

Run it before opening each PR and summarise the results in the PR description. Results needs live APIs: point it at the Vercel preview for that page (MSW later).

Manual checks before merging each page: iPhone home indicator vs sticky bar; panel open → background doesn't scroll and back gesture closes it; arrow keys on level bars; keyboard never covers the search bar or suggestions.

## Suggested PR order

1. Playwright setup + shared mobile header + level bar component (used on desktop criteria and the results drawer too).
2. Home mobile (search bar + keyboard handling).
3. Criteria mobile (cards, bottom bar, summary panel, search).
4. Results mobile layout (score card, compact cards, closest-only).
5. Price chart rework (end labels + highlight, desktop and mobile) + formatting rules.
6. Results bottom bar + adjust panel.
7. How it works mobile.
