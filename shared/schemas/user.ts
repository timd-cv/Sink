import { z } from 'zod'

export const RoleSchema = z.enum(['admin', 'user'])
export type Role = z.infer<typeof RoleSchema>

export const UserSchema = z.object({
  oid: z.string().trim().min(1).max(128),
  email: z.string().trim().email().max(256),
  name: z.string().trim().max(256).optional(),
  role: RoleSchema.default('user'),
  active: z.boolean().default(true),
  createdAt: z.number().int().safe().default(() => Math.floor(Date.now() / 1000)),
  lastLoginAt: z.number().int().safe().optional(),
})

export type User = z.infer<typeof UserSchema>

export const UserUpdateSchema = z.object({
  role: RoleSchema.optional(),
  active: z.boolean().optional(),
})

export type UserUpdate = z.infer<typeof UserUpdateSchema>
