import type { User } from '#shared/schemas/user'
import type { Session } from './session'

declare module 'h3' {
  interface H3EventContext {
    user?: User
    session?: Session
  }
}

export {}
