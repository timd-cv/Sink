import type { H3Event } from 'h3'
import { getSession } from './session'
import { getUser } from './users'

export function isAuthPublicPath(path: string): boolean {
  const pathname = path.split('?')[0]
  return pathname === '/api/auth/login' || pathname === '/api/auth/callback'
}

export async function authenticateRequest(event: H3Event): Promise<void> {
  const config = useRuntimeConfig(event)
  const path = event.path

  if (!path.startsWith('/api/'))
    return
  if (isAuthPublicPath(path))
    return

  const token = getHeader(event, 'Authorization')?.replace(/^Bearer\s+/, '')
  if (token && token === config.siteToken)
    return

  if (config.public.authMode === 'oidc') {
    const session = await getSession(event)
    if (!session) {
      throw createError({ status: 401, statusText: 'Unauthorized' })
    }
    const user = await getUser(event, session.oid)
    if (!user || !user.active) {
      throw createError({ status: 403, statusText: 'User account is inactive' })
    }
    event.context.user = user
    event.context.session = session
    return
  }

  if (token && token.length < 8) {
    throw createError({ status: 401, statusText: 'Token is too short' })
  }
  throw createError({ status: 401, statusText: 'Unauthorized' })
}

export function requireAdmin(event: H3Event): void {
  const user = event.context.user
  if (!user || user.role !== 'admin') {
    throw createError({ status: 403, statusText: 'Admin only' })
  }
}
