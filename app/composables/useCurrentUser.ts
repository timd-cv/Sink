import { useState } from '#imports'
import { computed } from 'vue'
import { useAPI } from '@/utils/api'

interface CurrentUser {
  oid: string
  email: string
  name?: string
  role: 'admin' | 'user'
}

interface MeResponse {
  authenticated: boolean
  user: CurrentUser | null
}

export function useCurrentUser() {
  const user = useState<CurrentUser | null>('current-user', () => null)

  async function refresh(): Promise<CurrentUser | null> {
    try {
      const res = await useAPI<MeResponse>('/api/auth/me')
      user.value = res.user
      return res.user
    }
    catch {
      user.value = null
      return null
    }
  }

  function clear() {
    user.value = null
  }

  const isAdmin = computed(() => user.value?.role === 'admin')
  const isAuthenticated = computed(() => user.value !== null)

  return { user, isAdmin, isAuthenticated, refresh, clear }
}
