# talk-remote

The contracts of a talk deck's console and remote control:

- `model/deck.ts` — `DeckHost`, the object `/talks/_shared/deck-console.js` puts on a deck's window, and `DeckSnapshot`, a deck's slides as static markup.
- `model/wire.ts` — the relay room on the Worker: path, roles, room ids, frame limits. The Worker reads it too (`worker/tsconfig.json`).
- `model/session.ts` — the messages host and remote exchange inside their encrypted frames, and the QR ticket.
