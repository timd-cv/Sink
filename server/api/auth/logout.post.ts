import { destroySession } from '../../utils/auth/session'

defineRouteMeta({
  openAPI: {
    description: 'Destroy the current session',
    security: [{ bearerAuth: [] }],
  },
})

export default eventHandler(async (event) => {
  await destroySession(event)
  return { ok: true }
})
