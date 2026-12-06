/** Everything the bot says to the owner in their private chat. */
export const botCopy = {
  buttons: {
    approve: 'Sync to stories',
    skip: 'Skip',
    view: (storyId: number) => `View story #${storyId}`,
    undo: 'Undo',
    restore: 'Restore'
  },
  toasts: {
    synced: 'Synced to stories.',
    skipped: 'Skipped. It stays in the channel only.',
    withdrawn: 'Taken off the stories.',
    restored: 'Back in the stories.',
    gone: 'This post is no longer waiting.',
    failed: 'That did not work. Try again.',
    forbidden: 'Only the owner can do this.'
  },
  replies: {
    owner: (mode: string, channel: string) =>
      `Watching ${channel} in ${mode} mode. Original posts come here.`,
    stranger: (id: number) => `Your Telegram id is ${id}.`
  }
} as const

export type BotToast = keyof typeof botCopy.toasts
