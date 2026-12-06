const PATH_PREFIX = '/photos/'
/** Telegram file ids are URL-safe base64. */
const FILE_ID = /^[\w-]+$/

/**
 * Signed addresses for the photos the bot serves: `/photos/<file id>/<signature>`.
 * Only a photo a story links to can be fetched, so the Worker is no open
 * proxy to every file the bot can see.
 */
export class PhotoLinks {
  private readonly origin: string
  private readonly key: Promise<CryptoKey>

  constructor(origin: string, secret: string) {
    this.origin = origin
    this.key = crypto.subtle.importKey(
      'raw',
      new TextEncoder().encode(secret),
      { name: 'HMAC', hash: 'SHA-256' },
      false,
      ['sign', 'verify']
    )
  }

  async url(fileId: string): Promise<string> {
    const signature = await crypto.subtle.sign('HMAC', await this.key, encode(fileId))
    return `${this.origin}${PATH_PREFIX}${fileId}/${toBase64Url(new Uint8Array(signature))}`
  }

  /** The file id a signed path names; null for any other path or a bad signature. */
  async verify(pathname: string): Promise<string | null> {
    if (!pathname.startsWith(PATH_PREFIX)) return null
    const [fileId, signature, ...rest] = pathname.slice(PATH_PREFIX.length).split('/')
    if (!fileId || !signature || rest.length > 0 || !FILE_ID.test(fileId)) return null
    const bytes = fromBase64Url(signature)
    if (bytes === null) return null
    const valid = await crypto.subtle.verify('HMAC', await this.key, bytes, encode(fileId))
    return valid ? fileId : null
  }
}

function encode(fileId: string): Uint8Array<ArrayBuffer> {
  return new Uint8Array(new TextEncoder().encode(`photo:${fileId}`))
}

function toBase64Url(bytes: Uint8Array): string {
  return btoa(String.fromCharCode(...bytes))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replace(/=+$/, '')
}

function fromBase64Url(value: string): Uint8Array<ArrayBuffer> | null {
  if (!/^[\w-]+$/.test(value)) return null
  try {
    const binary = atob(value.replaceAll('-', '+').replaceAll('_', '/'))
    return Uint8Array.from(binary, (char) => char.charCodeAt(0))
  } catch {
    return null
  }
}
