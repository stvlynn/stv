import { describe, expect, it } from 'vitest'
import { type BotUpdate, InvalidUpdateError, parseUpdate } from './telegram-update.ts'

function channelPost(update: BotUpdate | null) {
  if (update?.kind !== 'channel-post')
    throw new Error(`expected a channel post, got ${update?.kind}`)
  return update
}

const chat = {
  id: -1001234567890,
  type: 'channel',
  username: 'stv_channel',
  title: 'Steven’s channel'
}

describe('parseUpdate', () => {
  it('reads a text post and its formatting', () => {
    const update = parseUpdate({
      update_id: 9,
      channel_post: {
        message_id: 42,
        chat,
        date: 0,
        text: 'Read @durov at t.me and docs',
        entities: [
          { type: 'mention', offset: 5, length: 6 },
          { type: 'url', offset: 15, length: 4 },
          { type: 'text_link', offset: 24, length: 4, url: 'https://core.telegram.org' },
          { type: 'hashtag', offset: 0, length: 4 }
        ]
      }
    })
    expect(update).toEqual({
      kind: 'channel-post',
      updateId: 9,
      event: 'posted',
      post: {
        channel: { id: chat.id, username: 'stv_channel', title: 'Steven’s channel' },
        messageId: 42,
        albumId: null,
        text: {
          text: 'Read @durov at t.me and docs',
          spans: [
            { kind: 'link', offset: 5, length: 6, url: 'https://t.me/durov' },
            { kind: 'link', offset: 15, length: 4, url: 'https://t.me' },
            { kind: 'link', offset: 24, length: 4, url: 'https://core.telegram.org' }
          ]
        },
        content: { kind: 'text' },
        isRepost: false
      }
    })
  })

  it('reads an edited photo in an album, by its largest size and caption', () => {
    const update = parseUpdate({
      update_id: 10,
      edited_channel_post: {
        message_id: 43,
        chat,
        media_group_id: '1357',
        photo: [{ file_id: 'small' }, { file_id: 'large' }],
        caption: 'Sunset',
        caption_entities: [{ type: 'bold', offset: 0, length: 6 }]
      }
    })
    expect(channelPost(update).event).toBe('edited')
    expect(channelPost(update).post).toMatchObject({
      albumId: '1357',
      content: { kind: 'photo', fileId: 'large' },
      text: { text: 'Sunset', spans: [{ kind: 'bold', offset: 0, length: 6 }] }
    })
  })

  it('marks forwarded posts as reposts', () => {
    const update = parseUpdate({
      update_id: 11,
      channel_post: {
        message_id: 44,
        chat,
        text: 'From elsewhere',
        forward_origin: { type: 'channel', chat: { id: -1 }, message_id: 1, date: 0 }
      }
    })
    expect(channelPost(update).post.isRepost).toBe(true)
  })

  it('sees a post without text or a photo as unsupported', () => {
    const update = parseUpdate({
      update_id: 12,
      channel_post: { message_id: 45, chat, video: { file_id: 'v' }, caption: 'Clip' }
    })
    expect(channelPost(update).post.content).toEqual({ kind: 'unsupported' })
  })

  it('reads a button press and the message it is under', () => {
    expect(
      parseUpdate({
        update_id: 15,
        callback_query: {
          id: 'cb1',
          from: { id: 777 },
          data: 'a:-100/42',
          message: { message_id: 9, chat: { id: 777, type: 'private' } }
        }
      })
    ).toEqual({
      kind: 'button',
      updateId: 15,
      callbackId: 'cb1',
      fromId: 777,
      data: 'a:-100/42',
      message: { chatId: 777, messageId: 9 }
    })
  })

  it('reads /start in a private chat only', () => {
    const start = (type: string, text: string) =>
      parseUpdate({
        update_id: 16,
        message: { message_id: 1, chat: { id: 777, type }, from: { id: 777 }, text }
      })
    expect(start('private', '/start')).toEqual({
      kind: 'start',
      updateId: 16,
      chatId: 777,
      fromId: 777
    })
    expect(start('private', 'hello')).toBeNull()
    expect(start('group', '/start')).toBeNull()
  })

  it('ignores other updates and rejects malformed ones', () => {
    expect(parseUpdate({ update_id: 13, my_chat_member: {} })).toBeNull()
    expect(() => parseUpdate({ channel_post: {} })).toThrow(InvalidUpdateError)
    expect(() => parseUpdate({ update_id: 14, channel_post: { chat } })).toThrow(InvalidUpdateError)
  })
})
