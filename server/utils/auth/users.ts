import type { User } from '#shared/schemas/user'
import type { H3Event } from 'h3'
import { UserSchema } from '#shared/schemas/user'

const USER_PREFIX = 'user:'

export async function getUser(event: H3Event, oid: string): Promise<User | null> {
  const { cloudflare } = event.context
  const { KV } = cloudflare.env
  const raw = await KV.get(`${USER_PREFIX}${oid}`, { type: 'json' }) as User | null
  return raw
}

export async function putUser(event: H3Event, user: User): Promise<void> {
  const { cloudflare } = event.context
  const { KV } = cloudflare.env
  await KV.put(`${USER_PREFIX}${user.oid}`, JSON.stringify(user), {
    metadata: { email: user.email, role: user.role, active: user.active },
  })
}

export async function listUsers(event: H3Event): Promise<User[]> {
  const { cloudflare } = event.context
  const { KV } = cloudflare.env
  const list = await KV.list({ prefix: USER_PREFIX, limit: 1000 })
  const users = await Promise.all(
    (list.keys || []).map(async (key: { name: string }) => {
      return await KV.get(key.name, { type: 'json' }) as User | null
    }),
  )
  return users.filter((u): u is User => u !== null)
}

export async function upsertUserOnLogin(
  event: H3Event,
  claims: { oid: string, email: string, name?: string },
): Promise<User> {
  const existing = await getUser(event, claims.oid)
  const now = Math.floor(Date.now() / 1000)

  if (existing) {
    const updated: User = { ...existing, email: claims.email, name: claims.name, lastLoginAt: now }
    await putUser(event, updated)
    return updated
  }

  const role = isBootstrapAdmin(event, claims.email) ? 'admin' : 'user'
  const created = UserSchema.parse({
    oid: claims.oid,
    email: claims.email,
    name: claims.name,
    role,
    active: true,
    createdAt: now,
    lastLoginAt: now,
  })
  await putUser(event, created)
  return created
}

function isBootstrapAdmin(event: H3Event, email: string): boolean {
  const { oidc } = useRuntimeConfig(event)
  const list = (oidc.adminEmails || '').split(',').map(e => e.trim().toLowerCase()).filter(Boolean)
  return list.includes(email.toLowerCase())
}
