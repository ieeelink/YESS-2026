# Venue map verification notes

- Campus map uses the supplied source vector PDF as its background. Floor maps use the supplied combined block plans.
- Room labels are indexed as destinations with source-derived label coordinates. All nine blocks and 21 floors have map sheets.
- Road links and block entrance attachments remain marked `approximate` wherever the source drawing does not establish a precise walking centerline or door. Organisers should verify the links listed in [the coverage report](../../../docs/venue-coverage-report.md) on site.
- QR points remain empty because no QR locations were supplied. Event-to-venue assignments remain unassigned until organisers provide them.

Run `npm run coverage:venues` to regenerate room coverage, unreachable starts, approximate outdoor links and approximate entrances.
