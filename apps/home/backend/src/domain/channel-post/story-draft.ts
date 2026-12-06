import { type ChannelPost, type FormattedText, sliceText, trimText } from './channel-post.ts'

/**
 * GitHub's limit for an issue title, which is where a story's caption lives.
 * Counted in code points so an emoji is never cut in half.
 */
export const CAPTION_MAX_LENGTH = 256

const ELLIPSIS = '…'

/** A story as the bot writes it: caption, optional photo, and the rest of the post's text. */
export interface StoryDraft {
  readonly caption: string
  readonly photoFileId: string | null
  /** Shown under the caption; null when the caption already says everything. */
  readonly body: FormattedText | null
}

/**
 * The post's first line becomes the caption and the lines after it the
 * body. A first line too long for a caption is cut short, and the whole text
 * goes in the body. A photo without a caption is captioned with the
 * channel's name, since a story needs one.
 */
export function draftStory(post: ChannelPost): StoryDraft {
  const photoFileId = post.content.kind === 'photo' ? post.content.fileId : null
  const text = trimText(post.text)
  if (text.text.length === 0) return { caption: post.channel.title, photoFileId, body: null }

  const lineEnd = text.text.indexOf('\n')
  const firstLine = (lineEnd === -1 ? text.text : text.text.slice(0, lineEnd)).trim()
  const codePoints = Array.from(firstLine)
  if (codePoints.length > CAPTION_MAX_LENGTH) {
    const caption =
      codePoints
        .slice(0, CAPTION_MAX_LENGTH - 1)
        .join('')
        .trimEnd() + ELLIPSIS
    return { caption, photoFileId, body: text }
  }

  const rest = lineEnd === -1 ? null : trimText(sliceText(text, lineEnd + 1, text.text.length))
  return { caption: firstLine, photoFileId, body: rest && rest.text.length > 0 ? rest : null }
}
