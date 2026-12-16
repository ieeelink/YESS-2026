# IEEE YESS 2026 Events Page — Implementation Brief

## Goal

Add an Events page to the IEEE YESS 2026 website. Use the supplied Leonardo.AI screenshots as layout and interaction inspiration, while keeping the existing YESS dark, emerald, and atmospheric visual identity. The supplied event poster and message provide the event content.

This is a planning brief only. No website implementation has been made.

## Visual direction

- Keep the existing IEEE YESS header/navigation and dark green palette.
- Use an editorial, spacious layout inspired by the reference: strong typographic hierarchy, generous black space, and a large featured visual beside concise event copy on wide screens.
- Use the supplied poster as the event’s main visual. Let its portrait format remain intact; do not crop or distort it.
- Use restrained emerald accents for labels, links, and calls to action. Keep the event information easy to scan.
- On mobile, stack the text and poster into one column, with the event title and primary details appearing before or immediately alongside the poster.

## Events listing page

Create an Events page with a clear page title and event cards. The initial listing includes:

### Featured card: Beyond the Prompt — From Prompts to Reality

- Display the supplied poster in the card.
- Show the event title, date, venue, and a short description beside or below the poster, depending on screen size.
- Make the poster and card a link to the event’s own detail page.
- Keep the card’s click target and keyboard focus state clear and accessible.

## Event detail page

Use a dedicated route for the featured event, for example `/events/beyond-the-prompt`. The detail page should include:

1. The full event poster, displayed without distortion.
2. Event title and description.
3. Date and venue.
4. Speaker information.
5. Registration status: **Registrations will open soon**. Do not show a working registration action until a registration destination is supplied.
6. Point of contact (POC) name and contact details once provided.
7. A clear way to return to the Events listing.

## Event content from the supplied poster and message

### Title

**BEYOND THE PROMPT — From Prompts to Reality**

### Introductory copy

*From prompts to possibilities, it’s time to turn your ideas into reality! 💡*

### Description

IEEE YESS’26 presents **BEYOND THE PROMPT – From Prompts to Reality**, a startup initiative by SkillFi, featuring **M. Soorya Narayan**, Founder & CEO of SkillFi.

Explore the possibilities of AI, go beyond prompting, and discover how to transform your ideas into real-world creations.

### Event details

- **Date:** 19 December 2026
- **Venue:** Mar Baselios College of Engineering and Technology (MBCET), Trivandrum
- **Speaker:** M. Soorya Narayan
- **Role:** Founder & CEO, SkillFi
- **Registration:** Registrations will open soon.
- **Point of contact:** Name and contact details have not been supplied yet; request these before publishing the event detail page.

### Closing line

*Prompt it. Build it. Make it real!*

## Interaction and accessibility

- Clicking the poster on the event card opens that event’s own detail page.
- Make the card link usable by keyboard and provide a visible focus state.
- Give the poster descriptive alt text identifying the event and speaker.
- Ensure text and emerald accents have sufficient contrast against the dark background.
- Respect reduced-motion preferences if page transitions or hover motion are added.

## Content needed before implementation

- POC’s name and preferred public contact detail (email or phone).
- Confirmation of the exact event route and any registration URL when registrations open.
- The original poster asset file in the project, preferably at its supplied resolution.
