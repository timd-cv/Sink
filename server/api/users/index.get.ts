import { requireAdmin } from '../../utils/auth/check'
import { listUsers } from '../../utils/auth/users'

defineRouteMeta({
  openAPI: {
    description: 'List all users (admin only)',
    security: [{ bearerAuth: [] }],
  },
})

export default eventHandler(async (event) => {
  requireAdmin(event)
  const users = await listUsers(event)
  return { users }
})
