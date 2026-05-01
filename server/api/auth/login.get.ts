import { z } from 'zod'
import { startLogin } from '../../utils/auth/oidc'

defineRouteMeta({
  openAPI: {
    description: 'Initiate Microsoft Entra OIDC login flow',
    parameters: [
      { name: 'redirect', in: 'query', required: false, schema: { type: 'string' } },
    ],
  },
})

const QuerySchema = z.object({
  redirect: z.string().trim().max(2048).optional(),
})

export default eventHandler(async (event) => {
  const config = useRuntimeConfig(event)
  if (config.public.authMode !== 'oidc') {
    throw createError({ status: 404, statusText: 'OIDC not enabled' })
  }
  const { redirect } = await getValidatedQuery(event, QuerySchema.parse)
  const url = await startLogin(event, redirect || '/dashboard')
  return sendRedirect(event, url, 302)
})
