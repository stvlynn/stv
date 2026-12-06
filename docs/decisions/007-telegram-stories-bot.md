# 007: A Telegram bot Worker for stories

## Decision

Posts in the owner's Telegram channel become stories through a Worker of its own, `stv-stories-bot` (`apps/home/worker/`), called by Telegram's webhook. It writes stories the way the owner does by hand: a `story` issue on `stvlynn/stv`, opened with the owner's fine-grained token. The homepage, the expiry job and the story rules do not change.

- **Separate Worker.** The bot holds secrets (bot token, GitHub token) that the site Worker does not, and deploys apart from the site's builds.
- **The story is the record.** The bot finds the story of a post by a key hidden in the issue body, among the owner's open stories. A post becomes at most one story, which makes Telegram's redeliveries safe without a database.
- **Review in a private chat.** In `approve` mode a post waits for the owner's Sync or Skip; in `optimistic` mode it becomes a story at once with an Undo, which closes the issue. Held posts are the one thing the issue cannot hold, so they wait in a KV namespace with a seven-day expiry. The owner is told about a post by a copy of it (`copyMessage`), so the chat shows exactly what would be published.
- **Photos through Telegram.** A story's photo is served by the Worker from Telegram's file storage (by file id, behind a signed link) and cached, instead of copied to R2.

## Consequences

The bot acts as the owner on GitHub: the token can write any issue on the repository. An edit to a post whose story has closed is ignored, since closed issues are not searched. Photo links depend on Telegram keeping the file and on the bot token: rotating it breaks earlier links, which matters little for stories that live a day.

## Alternatives considered

- **A GitHub App.** Its issues are opened by the app's bot account, which is not a moment's author.
- **Workers KV for the post-to-issue map.** KV is eventually consistent across locations, and the issue body already has room for the key. KV holds only posts waiting for approval, which are read minutes or hours after they are written.
- **R2 for photos.** Durable, but one more resource to create and bind for images that are shown for a day.
