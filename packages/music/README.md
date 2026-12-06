# @stv/music

Songs and timed lyrics, shared by the blog (its build, its player and its Worker) and the homepage's playlist.

| Entry | Holds |
| --- | --- |
| `@stv/music` | The `Track` model, LRC parsing, the sung line at a time, translation rules, YouTube link parsing. Pure TypeScript. |
| `@stv/music/lookup` | `resolveSong`: title, artist, length and covers from YouTube Music, lyrics from LRCLib and NetEase. Takes a `FetchJson`, so Node and a Worker each bring their own. |
| `@stv/music/youtube-embed` | `YouTubeEmbed`: a youtube-nocookie.com player driven over `postMessage`, with no script from YouTube. Browser only. |

See [docs/frontend/music.md](../../docs/frontend/music.md).
