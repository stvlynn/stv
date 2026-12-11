# 008: A Durable Object relay for talk remote control

## Status

Accepted

## Context

A talk's console (the host, on the presenter's laptop) and the phone or tablet that drives it (the remote) have to meet before they can speak. They exchange a WebRTC offer, an answer and ICE candidates, then move to a peer-to-peer DataChannel when the network allows and stay on the meeting point when it does not. The meeting point must keep one room per pairing and forward frames both ways.

Every frame is already AES-GCM ciphertext. The key lives in the QR code's URL fragment, which a browser never sends to the server, so the relay has nothing to decrypt and nothing it should store.

## Decision

The site Worker relays each room as a SQLite-backed Durable Object, `TalkRemoteRoom`, bound as `TALK_REMOTE_ROOMS`. The object's name is the room id (`idFromName`), so the host and the remote land on the same instance. Sockets use the WebSocket Hibernation API: the object sleeps while the sockets stay connected, and it stores nothing. A socket's tag is its role (`host` or `remote`) and that tag survives hibernation. A `ping` is answered with `pong` by `setWebSocketAutoResponse`, which does not wake the object.

The Worker can see ciphertext and the timing of frames. It cannot see commands, the key, or the offer. It does not parse, log or store what a client sends. It wraps each text frame as a `msg` frame and tells each side whether the other role is connected.

Limits: one open socket per role (a newer socket closes the older one), and a text frame over `MAX_FRAME_LENGTH` or a binary frame closes the sender. Against abuse of the endpoint: a client IP may open 20 sockets a minute per Cloudflare location (the `TALK_REMOTE_JOINS` rate-limiting binding; more is 429), and a socket may relay 1,200 frames per 10 seconds (counted in its attachment, so the count survives hibernation; more closes it with 1008). Drawing over the relay stays well under that. A Turnstile check before pairing was considered and left out for now: it would add a network round trip on the presenter's side before every pairing. Clients negotiate the DataChannel over this relay themselves; the Worker stays a room either way.

## Consequences

Idle rooms cost no Durable Object duration. A compromised or curious Worker learns who is connected and when frames move, not what they say. A second tab of the same role takes the socket over, which is the whole of that role's presence. The class is SQLite-backed because that is how new Durable Objects are declared, and it never writes a row. Lowering the Worker's compatibility date below the automatic WebSocket close reply would leave close handshakes half-open; the date in `wrangler.jsonc` stays at or after that default.

## Alternatives considered

- **A stateless Worker.** Two isolates cannot hold each other's sockets. Something has to own both ends of a room for as long as they are connected.
- **A mailbox in KV or a database.** The relay has nothing to remember, and a mailbox would keep ciphertext around and add a round trip.
- **Dropping the relay once the DataChannel opens.** Whether the peer connection comes up is the clients' decision, and they still need the room when it does not.

## References

- `apps/blog/src/entities/talk-remote/model/wire.ts` — the wire contract shared with the browsers.
- `apps/blog/worker/infrastructure/talk-remote-room.ts` — the room.
- [Use WebSockets (hibernation)](https://developers.cloudflare.com/durable-objects/best-practices/websockets/)
- [Durable Object state](https://developers.cloudflare.com/durable-objects/api/state/) — `acceptWebSocket`, tags, `setWebSocketAutoResponse`.
