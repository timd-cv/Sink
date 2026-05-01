import type { User } from '#shared/schemas/user'
import type { H3Event } from 'h3'

export const SESSION_COOKIE = 'sink_session'
const SESSION_PREFIX = 'session:'

export interface Session {
  id: string
  oid: string
  email: string
  role: 'admin' | 'user'
  expiresAt: number
}

function newSessionId(): string {
  const bytes = new Uint8Array(32)
  crypto.getRandomValues(bytes)
  return Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('')
}

export async function createSession(event: H3Event, user: User): Promise<Session> {
  const { cloudflare } = event.context
  const { KV } = cloudflare.env
  const { oidc } = useRuntimeConfig(event)
  const ttl = oidc.sessionTtl
  const id = newSessionId()
  const session: Session = {
    id,
    oid: user.oid,
    email: user.email,
    role: user.role,
    expiresAt: Math.floor(Date.now() / 1000) + ttl,
  }
  await KV.put(`${SESSION_PREFIX}${id}`, JSON.stringify(session), { expirationTtl: ttl })
  setCookie(event, SESSION_COOKIE, id, {
    httpOnly: true,
    secure: true,
    sameSite: 'lax',
    path: '/',
    maxAge: ttl,
  })
  return session
}

export async function getSession(event: H3Event): Promise<Session | null> {
  const id = getCookie(event, SESSION_COOKIE)
  if (!id)
    return null
  const { cloudflare } = event.context
  const { KV } = cloudflare.env
  const session = await KV.get(`${SESSION_PREFIX}${id}`, { type: 'json' }) as Session | null
  if (!session)
    return null
  if (session.expiresAt < Math.floor(Date.now() / 1000)) {
    await KV.delete(`${SESSION_PREFIX}${id}`)
    return null
  }
  return session
}

export async function destroySession(event: H3Event): Promise<void> {
  const id = getCookie(event, SESSION_COOKIE)
  if (id) {
    const { cloudflare } = event.context
    const { KV } = cloudflare.env
    await KV.delete(`${SESSION_PREFIX}${id}`)
  }
  deleteCookie(event, SESSION_COOKIE, { path: '/' })
}
