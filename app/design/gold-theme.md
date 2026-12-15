# Matte gold theme: design notes
Scope: `html[data-theme="gold"]` in src/styles.css only; Rose untouched.

## Audit (before)
- Borders (--line) 1.0-1.3:1 vs surfaces; options/chips/inputs barely visible.
- --grey text 3.97-4.4:1 on raised surfaces; --on-blush on --blush 4.15:1.
- Page/card/raised nearly identical; ink #E4DFD3 slightly glaring; one yellow for everything.
- 8 failing pairs (contrast.py: text <4.5, borders/icons <3).

## Scale
- Elevation: ivory #141311 (page) < white #1C1A17 (card) < cream #25221E (raised/inset) < beige #2F2B26 (popover/selected).
- Text: ink #DDD6C6, char #B5AD9B, grey #9D9584 (all >=4.5 on every surface).
- Yellow: rose #D4A82E (CTA/active only), gold1 #E0BC5A (h1, links), butter #E8DAA8 (h2, table heads), soft #2D271A (tint), plum/blush/amber dim ochre (decor, fills).
- Borders: --line decorative; --edge #8A8372 (>=3:1) for options, chips, inputs, buttons.
- States: right = sage + check, wrong = brick on --errbg + cross, selected = tint + gold ring; focus = 3px butter ring.
- Headings: h1 gold1 display, h2 butter, h3 ink. Callouts: tint + 4px gold bar. Tables: dark-gold header, zebra rows. Links underlined gold.

## Result
Failing pairs 8 -> 0 (python3 /home/claude/contrast.py).
