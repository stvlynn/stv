import type { TalkRemoteRoom } from './infrastructure/talk-remote-room';

export interface Env {
  /** The built site (`dist/`), served by Workers Static Assets. */
  ASSETS: Fetcher;
  /** One Durable Object per talk-remote room. The name is the room id. */
  TALK_REMOTE_ROOMS: DurableObjectNamespace<TalkRemoteRoom>;
}
