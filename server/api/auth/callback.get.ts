import { z } from 'zod'
import { completeLogin } from '../../utils/auth/oidc'
import { createSession } from '../../utils/auth/session'
import { upsertUserOnLogin } from '../../utils/auth/users'

defineRouteMeta({
  openAPI: {
    description: 'OIDC callback endpoint — exchanges authorization code for session',
  },
})

const CallbackQuerySchema = z.object({
  code: z.string().trim().min(1),
  state: z.string().trim().min(1),
})

export default eventHandler(async (event) => {
  const config = useRuntimeConfig(event)
  if (config.public.authMode !== 'oidc') {
    throw createError({ status: 404, statusText: 'OIDC not enabled' })
  }
  const { code, state } = await getValidatedQuery(event, CallbackQuerySchema.parse)
  const { claims, redirectTo } = await completeLogin(event, code, state)
  const user = await upsertUserOnLogin(event, claims)
  if (!user.active) {
    throw createError({ status: 403, statusText: 'User account is inactive' })
  }
  await createSession(event, user)
  return sendRedirect(event, redirectTo, 302)
})
