import type { H3Event } from 'h3'
import { createRemoteJWKSet, jwtVerify } from 'jose'

const STATE_PREFIX = 'oidc:state:'
const STATE_TTL = 600

export interface IdTokenClaims {
  oid: string
  email: string
  name?: string
}

interface PendingState {
  codeVerifier: string
  redirectTo: string
}

function base64UrlEncode(bytes: Uint8Array): string {
  let str = ''
  for (const b of bytes) str += String.fromCharCode(b)
  return btoa(str).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function randomBase64Url(byteLen: number): string {
  const bytes = new Uint8Array(byteLen)
  crypto.getRandomValues(bytes)
  return base64UrlEncode(bytes)
}

async function sha256Base64Url(input: string): Promise<string> {
  const data = new TextEncoder().encode(input)
  const digest = await crypto.subtle.digest('SHA-256', data)
  return base64UrlEncode(new Uint8Array(digest))
}

export function authorizeUrl(tenantId: string): string {
  return `https://login.microsoftonline.com/${tenantId}/oauth2/v2.0/authorize`
}

export function tokenUrl(tenantId: string): string {
  return `https://login.microsoftonline.com/${tenantId}/oauth2/v2.0/token`
}

export function jwksUrl(tenantId: string): string {
  return `https://login.microsoftonline.com/${tenantId}/discovery/v2.0/keys`
}

export function issuer(tenantId: string): string {
  return `https://login.microsoftonline.com/${tenantId}/v2.0`
}

export async function startLogin(event: H3Event, redirectTo: string): Promise<string> {
  const { cloudflare } = event.context
  const { KV } = cloudflare.env
  const { oidc } = useRuntimeConfig(event)

  if (!oidc.tenantId || !oidc.clientId || !oidc.redirectUri) {
    throw createError({ status: 500, statusText: 'OIDC not configured' })
  }

  const state = randomBase64Url(32)
  const codeVerifier = randomBase64Url(48)
  const codeChallenge = await sha256Base64Url(codeVerifier)

  const pending: PendingState = { codeVerifier, redirectTo }
  await KV.put(`${STATE_PREFIX}${state}`, JSON.stringify(pending), { expirationTtl: STATE_TTL })

  const params = new URLSearchParams({
    client_id: oidc.clientId,
    response_type: 'code',
    redirect_uri: oidc.redirectUri,
    response_mode: 'query',
    scope: 'openid profile email',
    state,
    code_challenge: codeChallenge,
    code_challenge_method: 'S256',
  })
  return `${authorizeUrl(oidc.tenantId)}?${params.toString()}`
}

export async function completeLogin(event: H3Event, code: string, state: string): Promise<{ claims: IdTokenClaims, redirectTo: string }> {
  const { cloudflare } = event.context
  const { KV } = cloudflare.env
  const { oidc } = useRuntimeConfig(event)
  const envSecret = (cloudflare.env as { NUXT_OIDC_CLIENT_SECRET?: string }).NUXT_OIDC_CLIENT_SECRET
  const clientSecret = oidc.clientSecret || envSecret || ''

  const stateKey = `${STATE_PREFIX}${state}`
  const pending = await KV.get(stateKey, { type: 'json' }) as PendingState | null
  if (!pending) {
    throw createError({ status: 400, statusText: 'Invalid or expired state' })
  }
  await KV.delete(stateKey)

  const body = new URLSearchParams({
    client_id: oidc.clientId,
    grant_type: 'authorization_code',
    code,
    redirect_uri: oidc.redirectUri,
    code_verifier: pending.codeVerifier,
  })
  if (clientSecret)
    body.set('client_secret', clientSecret)

  const tokenRes = await fetch(tokenUrl(oidc.tenantId), {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body,
  })
  if (!tokenRes.ok) {
    const errText = await tokenRes.text()
    let summary = errText.slice(0, 400)
    try {
      const parsed = JSON.parse(errText) as { error?: string, error_description?: string }
      summary = `${parsed.error}: ${(parsed.error_description || '').slice(0, 300)}`
    }
    catch {}
    console.error('[oidc] token exchange failed:', summary)
    throw createError({ status: 401, statusMessage: `Token exchange failed: ${summary}` })
  }
  const tokens = await tokenRes.json() as { id_token?: string }
  if (!tokens.id_token) {
    throw createError({ status: 401, statusText: 'No id_token in response' })
  }

  const jwks = createRemoteJWKSet(new URL(jwksUrl(oidc.tenantId)))
  const { payload } = await jwtVerify(tokens.id_token, jwks, {
    issuer: issuer(oidc.tenantId),
    audience: oidc.clientId,
  })

  const oid = (payload.oid as string | undefined) || (payload.sub as string | undefined)
  const email = (payload.email as string | undefined)
    || (payload.preferred_username as string | undefined)
    || (payload.upn as string | undefined)
  const name = payload.name as string | undefined

  if (!oid || !email) {
    throw createError({ status: 401, statusText: 'id_token missing oid or email' })
  }

  return {
    claims: { oid, email, name },
    redirectTo: pending.redirectTo || '/dashboard',
  }
}
