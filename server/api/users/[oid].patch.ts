import { UserUpdateSchema } from '#shared/schemas/user'
import { requireAdmin } from '../../utils/auth/check'
import { getUser, putUser } from '../../utils/auth/users'

defineRouteMeta({
  openAPI: {
    description: 'Update a user (admin only)',
    security: [{ bearerAuth: [] }],
  },
})

export default eventHandler(async (event) => {
  requireAdmin(event)
  const oid = getRouterParam(event, 'oid')
  if (!oid) {
    throw createError({ status: 400, statusText: 'Missing oid' })
  }
  const update = await readValidatedBody(event, UserUpdateSchema.parse)
  const existing = await getUser(event, oid)
  if (!existing) {
    throw createError({ status: 404, statusText: 'User not found' })
  }
  if (event.context.user?.oid === oid && update.role && update.role !== 'admin') {
    throw createError({ status: 400, statusText: 'Cannot demote yourself' })
  }
  if (event.context.user?.oid === oid && update.active === false) {
    throw createError({ status: 400, statusText: 'Cannot deactivate yourself' })
  }
  const updated = { ...existing, ...update }
  await putUser(event, updated)
  return { user: updated }
})
