# BuilderLab — landing page prototype

Interactive build of the **BuilderLab landing page (v5)** from the Figma file *BuilderLab (Copy) → ✅ Final for developers → 01 Website · Landing page*. It's plain HTML, CSS and JavaScript with no build step and no dependencies, so it opens in any browser and drops straight into whatever stack you choose.

Treat it as the reference for **layout, copy, motion and interaction**. Rebuild it in the production framework; don't ship it as is.

## Run it

```bash
# any static server works, e.g.
npx serve .
# or just open index.html in a browser
```

`builderlab-preview.html` is the same page with every asset inlined into one file, for sharing without a server. Edit `index.html` and `assets/`, not the preview.

## Structure

```
index.html                 page markup, one <section> per Figma frame
assets/css/styles.css      tokens (top of file) + all styles
assets/js/main.js          page interactions
assets/js/block-trail.js   cursor effect (self-contained)
assets/img/                renders and photos exported from Figma (WebP)
```

## Design tokens

These mirror the Figma variables. Keep the names when you port them.

| Token | Value | Use |
|---|---|---|
| `text/primary` | `#0c0c0d` | headings, body |
| `text/secondary` | `#404040` | supporting copy |
| `text/muted` | `#6b6b6b` | captions, labels |
| `action/primary` | `#2f66e8` | anything you can act on (buttons, links, ticks) |
| `border/default` | `#e5e5e5` | dividers, panel edges |
| `border/strong` | `#d4d4d4` | pills, inputs |
| `bg/subtle` | `#f5f5f5` | alternating sections |
| `status/success` | `#1e8a4c` | "Checked" tags |
| `status/warning` | `#b45309` | "Please check" tags |
| Radius | 8 / 16 / 24 / pill | small / control / composer / pills |
| Type | Geist + Geist Mono | Mono only for figure captions and spec labels |

Blue means "you can act on this". Don't use it for decoration.

**Theme:** the app is **dark by default**, with an optional light theme in Settings → Appearance (founder decision, 6 Dec 2026). The landing page itself stays light, and its app windows show the dark app. Dark bands: "Hardware shouldn't take a team of engineers", the app windows, and the closing prompt, which runs into the footer.

**Currency:** all product prices are in **USD** (shown as US$). The S$100k prize stays in SGD because it is the real prize amount.

## Motion spec

All motion is switched off with `prefers-reduced-motion: reduce`.

| Where | What happens | Timing |
|---|---|---|
| Hero headline | Each line rises out of a mask, once on load | 900 ms, `cubic-bezier(.2,.8,.2,1)`, 120 ms stagger |
| Hero + closing prompts | Placeholders type and delete example ideas (each box has its own list), with a typing caret; they pause while focused or filled. The closing box rises in and briefly lights its border | 45 ms per character |
| Hero exploded view | Built from 10 cut-out layers (`assets/img/hero/`), all driven by one `spread` value: 0.3 = assembled, 1 = exploded. On load the parts start assembled and spring apart, centre parts first. Idle: the stack breathes ±3.5%. Hover: pulls apart 14% more, with depth parallax that follows the cursor and a label on the part under the pointer. Scrolling past the hero pulls it apart further. The Assembled / Exploded toggle matches the app's 3D viewer. Blue crosshair with an X/Y readout in mm | spring per layer, 4.5 s breathe |
| Idea pills, "Try this idea" | Scroll to the hero prompt and type the idea into it | 14 ms per character |
| Prompt submit | Empty → shake and inline hint. Filled → prototype note (**wire to sign-up → spec**) | 350 ms shake |
| Primary buttons | Light sheen sweeps across on hover; send buttons and the header CTA lean toward the cursor | 600 ms |
| Why we built this | Section pins below the header for about 2.4 screens. Problem cards slide up and stack; stacked cards collapse to their title, shrink 3.5% and dim per level; the white "fix" card lands last and underlines its blue words. Stack height adapts to the viewport, so nothing is cut off | 600 ms per card |
| App windows | Lift 4 px on hover, each with an address bar. They show the app in its default dark theme | 500 ms |
| Step 1 window | Types example prompts in the composer, pulses Send, loops | starts at 40% in view |
| Step 2 window | Working spec sheet. "Checked" tags pop in one by one, then "Size and shape" opens with a gentle nudge. Every section opens on click; rows highlight and show Edit on hover. **Approve stays disabled until "Looks right" is pressed**, then runs a build: phase label, progress bar, and "What happens next" ticks green | 200 ms stagger, 350 ms accordion |
| Step 3 window | Working app tabs (click, or arrow keys). **3D layout:** viewer pans down the exploded build; the part card cycles and highlights its legend row; “Show in parts list” jumps to that row and flashes it. **Parts:** totals cards and a full parts table (buy vs print, supplier, price, S$20.70 total) with an Order button. **Files:** ZIP with “Download all” progress plus 8 file rows with per-file download feedback. **Build guide:** all 12 steps clickable, with an image, pin table, tools and warnings per step; Previous / “Done, next step” move through it and fill the progress bar. The address bar updates per tab | 450 ms panel fade, 2.8 s per part |
| Every part | Quiet ink markers with a pulsing ring. Hovering a row or marker turns it blue and shows a label chip; the list row gets a blue edge. When idle, it tours the six parts on its own | 1.8 s per part |
| Idea cards | Enter one after another. On hover the panel tilts toward the cursor, the render lifts toward you, the grid shifts, the corner mark turns blue, and "Try this idea" fills blue from below with its arrow sliding | 90 ms stagger, 600 ms spring |
| Stories | Featured photo wipes in from the left. Rows enter one after another; on hover the thumbnail rounds and zooms, the text slides right, an underline draws across and the arrow button fills and turns | 1.1 s wipe, 450 ms hover |
| FAQ | One answer open at a time; height animates | 280 ms open / 200 ms close |
| Section headings | Fade up 16 px once when they enter the viewport (headings and step text only, on purpose) | 700 ms |

## Cursor effect: block trail

`assets/js/block-trail.js` lays small blocks on the same **24 px grid** as the drawing panels as the pointer moves. Each block pops in, holds, then settles 5 px and fades. About 1 in 6 blocks is filled blue. Clicking snaps four blocks together into the 2×2 shape of the BuilderLab mark.

- Canvas overlay with `pointer-events: none`, so it never blocks clicks.
- Blocks switch to white outlines over dark areas (`.why`, `.footer`, `.window.dark`, or anything with `data-dark`).
- Off on touch devices (`pointer: coarse`) and with reduced motion.
- Settings live in `BlockTrail.config` (cell size, lifetime, max blocks, accent frequency).
- `window.BlockTrail.disable()` / `.enable()` to toggle at runtime.

## Before launch (open items)

- [ ] **Credit costs are placeholders.** The founder will confirm them once generation costs are known. Until then, the "1 / 3 credits" in the app windows are examples and the FAQ gives no numbers.
- [ ] Print-and-post launches in Singapore first; delivery times and supported countries are still to confirm.
- [ ] Prompt submit should go to sign-up, then the spec sheet, carrying the prompt through (e.g. `?prompt=`).
- [ ] Pricing, Sign in, story pages and footer links point to `#` placeholders.
- [ ] Contact email `hello@builderlab.example` is a placeholder.
- [ ] Step 3 prices, file sizes and build steps come from the Figma mock. Wire them to real project data.
- [ ] FAQ answers for what it won't build, print-and-post, cost and file ownership come from the founder (6 Dec 2026). "What's in the ZIP?" and "How long does it take?" were written from the app designs; have the team confirm them.
- [ ] Add analytics events: prompt submit, idea pill click, "Try this idea", FAQ open.
- [ ] Export renders at 2× from Figma for retina if file size allows. Current WebPs are 1×.
- [ ] The hero layers were cut from the flat render. For production, export each part as its own transparent PNG from the 3D source so edges are perfect and the assembled state can sit properly inside the case.
