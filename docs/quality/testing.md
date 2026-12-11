# Testing

`pnpm check` runs Astro diagnostics, validates content schemas, typechecks the blog's Worker, runs the blog's Vitest unit tests (`apps/blog/src/**/*.test.ts`, such as the inline-comment format) and runs homepage typechecking (frontend and the stories bot Worker), ESLint and Vitest. CI also checks homepage formatting, builds the static site and runs `pnpm test:build`.

The build tests read the generated files to verify homepage languages and links, canonical and alternate metadata, comments, search, OG images, RSS GUIDs, the sitemap and unchanged attachment bytes. They also check that the muShenzhen editions share slide anchors and that the homepage links to the expected edition in each language. They use the checked-in photo snapshot. Homepage unit tests cover the photo adapter with stubbed fetch, the stories bot (Telegram update parsing, repost and channel filtering, story drafts, issue bodies, signed photo links, the webhook's answers), locale configuration, post link and date formatting, and motion text utilities.

UI changes need a desktop and mobile browser check in light and dark themes. Verify redirects and any configured integrations at the actual Cloudflare hostname during [cutover](../operations/site-migration.md).

## Test pyramid

1. **Unit tests** — fast, isolated tests for domain logic and pure functions.
2. **Integration tests** — verify repositories, external-service clients, and API endpoints against real or test doubles.
3. **End-to-end tests** — verify critical user journeys through the full stack.

## Unit tests

- Place unit tests next to the source file or in a `__tests__` directory.
- Test domain invariants and edge cases thoroughly.
- Do not test framework code.

## Integration tests

- Use a test database or in-memory equivalent.
- Reset state between tests.
- Test the boundary between layers (e.g., repository mapping).

## End-to-end tests

- Cover the most important user journeys only.
- Keep them stable and fast enough to run in CI.
- Use deterministic test data.

## Test data

- Use factories, not fixtures, for test data.
- Avoid shared mutable state between tests.

## Naming

- Test descriptions should read like specifications: `it('rejects a negative amount')`.
- Group tests by behavior, not by method name.

## Coverage

- Aim for high coverage of domain and application layers.
- Do not chase 100% coverage at the expense of meaningful tests.
