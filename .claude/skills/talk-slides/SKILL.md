---
name: talk-slides
description: Create, translate, or revise an HTML slide deck for this site's /talks/ pages using the muShenzhen template, including speaker notes, animated demo scenes, mobile viewing, and the shared Esc console with settings and phone remote control.
---

# Talk slides

Read [Adding a talk](../../../docs/operations/local-dev.md#adding-a-talk) for the publishing contract. Use the [muShenzhen deck](../../../content/talks/mushenzhen-aaif-2026/slides/) as the reference for the 1920 × 1080 stage, speaker notes, transitions, and interactive demos.

## Develop the deck

1. Ground the outline in the speaker's brief and the source project. Establish an opening problem, the argument or demo that answers it, and a close. Draft the on-screen copy and spoken notes separately. Put one point on each slide and move supporting detail into its `aside`. Identify which screenshots, photos, diagrams, and deep links the story actually needs. A QR code on a slide encodes a short link declared under `links` in `talk.yaml`, not a long URL.
2. Use an editable source with a shell, an order manifest, and one HTML fragment per slide. Keep slide IDs stable across languages. Use the muShenzhen stage and visual primitives where they fit. Give the new deck its own title, visual assets, and presenter channel. Keep the horizontal layout readable at phone scale.
3. For motion, start with a static end frame. Use `data-magic` pairs on adjacent slides for continuous objects. For a recorded-style demo, copy the stage primitives only as needed and give each scene a mount/cleanup lifecycle. Let a scene's `step(direction)` consume intermediate beats before deck navigation. Under reduced motion, show the finished state. Use actual project commands and values in demos.
4. For an additional language, translate the slide text, notes, accessibility text, and scene copy together. Reflow paragraphs, tables, diagrams, and staged terminal lines for the target language. Preserve slide order and the meaning of each beat. Keep literal commands, identifiers, and URLs intact.
5. Build the static deck. Keep shared assets and scripts at the root of the deck output and use relative URLs in each edition. Integrate the shared mobile guide with the viewer's own step callback. Publish all editions and assets together and confirm that every declared translation has an index file.
6. Integrate the shared console with `mountDeckConsole` from `/talks/_shared/deck-console.js` (contract in [Adding a talk](../../../docs/operations/local-dev.md#adding-a-talk)); the muShenzhen `js/deck.js` is the reference adapter. Do not build an overview, settings panel, remote or annotation layer inside a deck: those live in the site (`apps/blog/src/widgets/talk-console`, `talk-remote` and their features) and every deck gets them through the adapter. The console reads slides from the live DOM, so give each slide a heading (`h1`/`h2`) for its tile title and keep spoken notes in its `aside`; the remote shows exactly that text. Write notes as Markdown in a plain-text `aside` when they need structure (headings, bold, lists). If slides draw content with script (demo scenes), pass `still` so previews show the finished frame; the muShenzhen adapter plays each scene offscreen with `ctx.still` set. Expose only options the deck really supports, and call `changed()` from the deck's own slide-change path. Leave it out of the presenter window.

## Preview and check

Use `pnpm dev` on this site. Walk each slide, including the longest text, interactive scenes, the transition into and out of each scene, and the final frame. Test reduced motion, presenter notes, the same numbered slide URL in each language, and portrait-to-landscape onboarding with left/right taps. Run `pnpm build` and `pnpm test:build` to verify the published tree.

Check the console too: Esc opens the overview at the current slide and each tile previews its slide's finished frame; a tile jumps there; every settings switch changes the deck and survives a reload. For remote control, run `pnpm build && pnpm preview` (the relay is a Durable Object in the Worker), open the deck, Esc → Remote, open the QR link in a phone-sized tab, allow the code on the laptop, then try previous/next, the slide grid, speaker notes, pen and laser on the presenting screen, and a reload of the deck tab (the phone should keep control).

## Original source workflow

The original Claude work is in the local PowerContext checkout under `talk-mushenzhen/project/` and `talk-mushenzhen/web/`. The maintained standalone copy is `~/code/mushenzhen-context-talk`, when available. Read its `README.md`, `src/order.json`, and `build.py` to see the source-to-output loop. The earlier Claude Slides artifact established the slide order and static composition. The web build added the fixed stage, recorded-style scenes, presenter controls, and versioned JS/CSS. Use the checked-in web deck when the standalone checkout is unavailable.

The standalone build can regenerate its font subset when the deck gains new glyphs. Changes to the published editions or viewer in this repository need to be carried forward when rebuilding an older standalone source. Compare the rebuilt output against the site copy before replacing it.
