defineRouteMeta({
  openAPI: {
    description: 'Get the current authenticated user',
    security: [{ bearerAuth: [] }],
  },
})

export default eventHandler((event) => {
  const user = event.context.user
  if (user) {
    return {
      authenticated: true,
      user: {
        oid: user.oid,
        email: user.email,
        name: user.name,
        role: user.role,
      },
    }
  }
  return { authenticated: true, user: null }
})
