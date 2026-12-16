# Stage 7 production QR blocker

The production QR check cannot complete because `CONFIG.SITE_URL` is null in
`src/content/config.ts`. The supplied files do not identify the deployed URL.
Using a guessed domain would produce unusable printed codes.

Set the final site URL, then run `npm run qr:venues`. This writes eight
SVG/PNG codes and a printable A4 PDF and SVG sheets to `docs/venue-qr/`.
Scan a code against the deployed site before printing.

The QR generator was exercised with `npm run qr:preview`. Its output under
`tmp/venue-qr-preview/` uses localhost and is for testing only. The A4 sheets
are marked as local previews.
