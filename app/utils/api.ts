import type { NitroFetchOptions, NitroFetchRequest } from 'nitropack'
import { navigateTo, useRuntimeConfig } from '#imports'
import { defu } from 'defu'
import { useAuthToken } from '@/composables/useAuthToken'

type APIOptions = Omit<NitroFetchOptions<NitroFetchRequest>, 'headers'> & {
  headers?: Record<string, string>
}

export function useAPI<T = unknown>(api: string, options?: APIOptions): Promise<T> {
  const { getToken, removeToken } = useAuthToken()
  const { authMode } = useRuntimeConfig().public

  const headers: Record<string, string> = {}
  const token = getToken()
  if (token) {
    headers.Authorization = `Bearer ${token}`
  }

  const baseOptions: NitroFetchOptions<NitroFetchRequest> = {
    headers,
    credentials: authMode === 'oidc' ? 'include' : 'same-origin',
  }

  const mergedOptions = defu(options || {}, baseOptions) as NitroFetchOptions<NitroFetchRequest>

  return $fetch<T>(api, mergedOptions).catch((error) => {
    if (error?.status === 401) {
      removeToken()
      navigateTo('/dashboard/login')
    }
    return Promise.reject(error)
  }) as Promise<T>
}
