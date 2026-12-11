import type { Dictionary } from './types'

export const ja: Dictionary = {
  meta: {
    title: 'Steven Lynn',
    description: '次世代の人間とエージェントのための基盤をつくっています。'
  },
  intro: {
    name: 'Steven Lynn',
    bio: ['大地コレクター | taste engineer | プロダクトマネージャー | AI を少々']
  },
  work: {
    title: '経歴',
    companies: {
      tencent: { name: 'Tencent', role: 'プロダクトマネージャー', period: '現在' },
      dify: { name: 'Dify', role: 'オペレーション', period: '以前' }
    }
  },
  writing: {
    title: '執筆',
    all: 'すべての記事'
  },
  talks: {
    title: '登壇'
  },
  photos: {
    title: '写真',
    more: 'Unsplash でもっと見る',
    gallery: 'Steven Lynn の写真',
    untitled: '無題の写真',
    viewOnUnsplash: 'Unsplash で見る',
    open: (alt: string) => `${alt}を開く`,
    viewer: {
      close: 'ビューアを閉じる',
      previous: '前の写真',
      next: '次の写真',
      zoomIn: '拡大',
      zoomOut: '縮小',
      panHelp:
        '拡大中は写真をドラッグして動かせます。このボタンにフォーカスしたまま矢印キーでも移動できます。',
      failed: '写真を読み込めませんでした。'
    }
  },
  coffeeChat: {
    title: 'コーヒーチャット',
    note: 'ご都合のよい時間をお選びください。',
    openInNewTab: '新しいタブで開く'
  },
  elsewhere: {
    title: 'リンク',
    links: {
      x: 'X',
      telegram: 'Telegram',
      github: 'GitHub',
      unsplash: 'Unsplash'
    }
  },
  socialCard: {
    alt: 'ボイジャー1号が約60億キロメートル彼方から撮影した、散乱した太陽光の帯の中に浮かぶ淡い青い点としての地球'
  },
  stories: {
    note: 'ノート',
    open: 'ストーリーズを見る',
    dialog: 'ストーリーズ',
    position: (current: number, total: number) => `ストーリー ${current}/${total}`,
    previous: '前のストーリー',
    next: '次のストーリー',
    pause: '一時停止',
    play: '再生',
    close: 'ストーリーズを閉じる',
    reply: 'GitHub で返信'
  },
  music: {
    play: '再生',
    pause: '一時停止',
    previous: '前の曲',
    next: '次の曲',
    seek: '再生位置',
    lyrics: '歌詞',
    playlist: 'プレイリスト',
    showPlaylist: 'プレイリストを開く',
    hidePlaylist: 'プレイリストを閉じる',
    listen: 'YouTube Music で聴く',
    unavailable: 'この曲はここでは再生できません',
    backToPlayer: 'プレーヤーに戻る'
  },
  preferences: {
    open: '言語と外観',
    language: '言語',
    darkMode: 'ダークモード'
  },
  notFound: {
    title: 'ページが見つかりません',
    home: 'ホームに戻る'
  }
}
