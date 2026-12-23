import crypto from 'node:crypto'

const SECRET = process.env.GITHUB_TOKEN_SECRET

export function encryptToken(plain: string): string {
  if (!SECRET) throw new Error('GITHUB_TOKEN_SECRET is not configured')
  const key = crypto.createHash('sha256').update(SECRET).digest()
  const iv = crypto.randomBytes(12)
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv)
  const enc = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()])
  const tag = cipher.getAuthTag()
  return `${iv.toString('base64')}.${tag.toString('base64')}.${enc.toString('base64')}`
}

export function decryptToken(stored: string): string {
  if (!SECRET) throw new Error('GITHUB_TOKEN_SECRET is not configured')
  const key = crypto.createHash('sha256').update(SECRET).digest()
  const [ivB64, tagB64, dataB64] = stored.split('.')
  if (!ivB64 || !tagB64 || !dataB64) throw new Error('Malformed token payload')
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(ivB64, 'base64'))
  decipher.setAuthTag(Buffer.from(tagB64, 'base64'))
  return Buffer.concat([decipher.update(Buffer.from(dataB64, 'base64')), decipher.final()]).toString('utf8')
}

export function fingerprint(plain: string): string {
  return crypto.createHash('sha256').update(plain).digest('hex').slice(0, 16)
}

export function hashShareToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex')
}

export function generateShareToken(): string {
  return crypto.randomBytes(24).toString('base64url')
}
