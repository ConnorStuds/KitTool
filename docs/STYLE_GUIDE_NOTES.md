# Style Guide Notes — Approved Background Treatment

Last updated: 2026-12-18  
Status: User-approved and locked as the current production background treatment.

## Approved direction: Layered current

The user selected the Page 2 **Layered current** exploration and approved using it consistently on both workflow pages:

- Page 1: `.club-stage`
- Page 2: `.garment-stage`

The treatment is a dark, near-black base with restrained forest-green wave bands and a fine trailing arc. It adds quiet ambient movement without competing with content, panels, controls, or garment imagery.

### Motion specification

- Main wave: 16-second ease-in-out infinite cycle.
- Trailing wave: 23-second ease-in-out infinite cycle.
- Both animations use background-position movement within the existing pseudo-element bounds.
- Each animation's first and final keyframe positions match, so the loop returns to its starting visual state without a jump.
- The trailing layer has a restrained opacity cycle (approximately 0.34 → 0.58 → 0.34).
- Respect `prefers-reduced-motion: reduce`: disable the ambient animations.

### Containment and layout safety — mandatory

The background must never change the page's dimensions or create horizontal/vertical scroll overflow.

The approved implementation achieves this by:

- Keeping both pseudo-elements at `inset: 0`; do not use negative insets to enlarge animated layers beyond the stage.
- Applying `clip-path: inset(0)` to contain their painted output.
- Avoiding transform-based animation (translation or scale), because transformed oversized layers can contribute to scrollable overflow.
- Creating the apparent movement by animating `background-position` on enlarged background textures inside the contained pseudo-elements.
- Keeping the background decoration behind content and independent of document flow. Do not add DOM elements, padding, margins, dimensions, grid tracks, or layout wrappers for the effect.

### Implementation reference

The approved CSS is in `src/App.css`, scoped to `.club-stage` and `.garment-stage` pseudo-elements. The final containment/seamless-loop correction is commit:

- `9e79a732e138e42ede63edf26454b3735794fb4d`

Earlier iterations are historical only; use the final commit as the reference for the approved result:

- `a1b3a6f37023d8271574e914199e6c9351cee107` — made movement perceptible.
- `9e79a732e138e42ede63edf26454b3735794fb4d` — removed overflow risk and made the loop seamless.

### Future-agent rules

1. Treat this background as approved and locked. Do not redesign, intensify, recolour, or replace it without a specific user request.
2. Keep the same treatment on Page 1 and Page 2 unless the user explicitly asks for a difference.
3. Preserve the existing Monolith palette and all panel/control/media treatments.
4. Never use negative pseudo-element insets or transform travel for this ambient background.
5. Preserve reduced-motion support.
6. If modifying the effect, inspect the final CSS and test both animation looping and horizontal/vertical overflow in the running app at relevant viewport sizes. Do not claim those checks unless actually performed.
7. The user's visual approval is the acceptance authority. The user confirmed the final result looked perfect on 2026-12-18.

## CSS pattern example

This is the intended technique, not a replacement for the exact current selectors or keyframe definitions:

```css
.stage::before,
.stage::after {
  content: "";
  position: absolute;
  inset: 0;
  clip-path: inset(0);
  pointer-events: none;
}

/* Animate the texture inside the contained layer, not the layer's box. */
.stage::before {
  background-size: 170% 170%;
  animation: ambient-wave 16s ease-in-out infinite;
}

.stage::after {
  background-size: 155% 155%;
  animation: trailing-wave 23s ease-in-out infinite;
}

@media (prefers-reduced-motion: reduce) {
  .stage::before,
  .stage::after {
    animation: none;
  }
}
```

The actual production implementation in `src/App.css` remains the source of truth for colours, gradients, keyframes, stacking and selector details.

## Luminous bevel direction — left/right panel rule

The directional highlight must follow the panel's position in its layout:

- **Left-side panels:** highlight begins at the upper-left. Use the 145deg highlight wash, radial glow positioned at `0% 0%`, and 155deg base gradient.
- **Right-side panels:** mirror the treatment so the highlight begins at the upper-right. Use the 215deg highlight wash, radial glow positioned at `100% 0%`, and 205deg base gradient.
- Keep the same colours, opacity, spread, border and shadow strength on both sides. Mirror direction only; do not make the right panel brighter or otherwise visually different.

### Production CSS example

```css
/* Left panel */
.panel-left {
  background:
    linear-gradient(145deg, rgba(203, 231, 145, .095) 0%, rgba(129, 160, 83, .025) 25%, transparent 48%),
    radial-gradient(ellipse 90% 72% at 0% 0%, rgba(89, 127, 54, .24), transparent 72%),
    linear-gradient(155deg, #111a10 0%, #0b120b 56%, #070b07 100%);
}

/* Right panel — mirror the highlight to the upper-right */
.panel-right {
  background:
    linear-gradient(215deg, rgba(203, 231, 145, .095) 0%, rgba(129, 160, 83, .025) 25%, transparent 48%),
    radial-gradient(ellipse 90% 72% at 100% 0%, rgba(89, 127, 54, .24), transparent 72%),
    linear-gradient(205deg, #111a10 0%, #0b120b 56%, #070b07 100%);
}
```

The Page 2 right-hand `.workflow-garment-detail` panel now follows this mirrored rule, matching the Page 1 New Club panel. The correction is in `src/App.css` and commit `fc01699ee1e415d9cd37f578d482330ae0571720`.
