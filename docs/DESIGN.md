# Visual design: "editorial atelier"

One design system for the storefront and the Admin. Tokens live in `apps/storefront/src/styles/florist.css` and `apps/backend/src/admin/styles/florist-admin.css`; keep the two palettes in step.

## Palette

| Token | Value | Use |
|---|---|---|
| Ivory | #faf7f2 | Page background |
| Porcelain | #fffdf9 | Cards, fields, panels |
| Sand / linen | #efe8dd / #e7ded1 | Image frames, placeholders |
| Border | #ddd3c5 | Hairlines |
| Ink / muted | #1f1f1c / #6b665e | Text |
| Botanical green / deep | #2f3e33 / #222e26 | Primary actions, focus, footer |
| Rose / blush | #c9a39b / #f3e7e3 | Footer headings, newsletter band |
| Brass | #a88a5a | Eyebrow labels and small marks only |

Medusa UI kit variables (`--button-inverted`, `--bg-interactive`, `--fg-interactive`, `--border-interactive`, focus rings, surfaces) are overridden so built-in buttons, fields, sliders and checkboxes follow the palette. The storefront's own UI kit in `modules/common/components/ui` uses the same colours.

## Type

- **Cormorant Garamond** (400–600, italic) for display, headings, product titles and prices. Use italics in a headline for one emphasised word, for example "Flowers & *gifts*".
- **Jost** for text, navigation and buttons. Buttons, navigation and labels are uppercase with wide letter spacing.
- The storefront loads both with `next/font/google`, which downloads them at build time and serves them from the site. The Admin keeps Inter for dense tables and uses Cormorant Garamond (bundled from `@fontsource/cormorant-garamond`) for page titles.

## Components

- `florist-eyebrow` (brass label with a rule), `florist-display`, `florist-heading`, `florist-title`, `florist-intro`.
- `florist-action` (green) and `florist-action-ghost` (outlined) buttons; `florist-link` with an underline that retracts on hover.
- Product cards: 4:5 linen frame, slow zoom on hover, serif title, muted price, quick view revealed on hover (always visible on touch screens). Products without photos show a drawn botanical mark, not a broken-image icon.
- Header with announcement bar, uppercase navigation and a cart count badge; the mega menu, footer and newsletter band follow the palette.
- Admin: brand panel and wording on the sign-in page (`widgets/florist-brand.tsx`, `i18n/json/en.json`), icons on every florist page, warm surfaces in light mode and warm charcoal in dark mode.

## Content to confirm with the merchant

The home page promises ("Choose your date", "A personal note", "Arranged by hand", "Secure checkout") and the product page notes describe features the site has, but the wording, the Toorak studio reference and the "Florist · Melbourne" subtitle need the merchant's approval. The merchant's logo, photography and copy replace the placeholders. The Admin store name is set under Settings → Store.

## Local hero preview

The original preview image was created using the built-in ImageGen tool. The optimized JPEG is saved at `apps/storefront/public/florist-editorial-preview.jpg`. It renders only when `FLORIST_PREVIEW_CONTENT=true`.

> Use case: photorealistic-natural. Asset type: original editorial florist storefront hero, horizontal landscape photo to be cropped to a near-square on desktop and 4:3 on mobile. Subject: a single large, loose and very real hand-tied arrangement of cream garden roses, mauve hellebores, a few muted plum ranunculus, and native eucalyptus stems on a deep moss-painted florist counter. Composition: generous bloom detail, stems and linen loosely visible, arrangement centered slightly right, visual interest goes to edges without losing the main subject in square crop. Scene: quiet Melbourne florist atelier, warm sandstone plaster and subtle natural shadows. Medium: contemporary magazine photography, analog feel, subtle grain, balanced studio daylight from a side window. Palette: deep botanical olive, cream, dusky violet, warm pink and muted neutrals. No writing, branding, copy, borders, people, or watermarks. Do not depict a specific competitor or shop.
