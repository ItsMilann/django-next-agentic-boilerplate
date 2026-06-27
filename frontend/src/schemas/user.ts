import { z } from 'zod'

export const UserSchema = z.object({
  id: z.string().uuid(),
  email: z.string().email(),
  first_name: z.string(),
  last_name: z.string(),
  full_name: z.string(),
  created_at: z.string().datetime(),
})

export const LoginSchema = z.object({
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
})

export const RegisterSchema = z
  .object({
    email: z.string().email('Enter a valid email address'),
    password: z.string().min(8, 'Use at least 8 characters'),
    first_name: z.string().trim().min(1, 'First name is required').max(150),
    last_name: z.string().trim().min(1, 'Last name is required').max(150),
  })

export const PaginatedUsersSchema = z.object({
  count: z.number().int().nonnegative(),
  next: z.string().url().nullable(),
  previous: z.string().url().nullable(),
  results: z.array(UserSchema),
})

export const AuthDataSchema = z.object({
  user: UserSchema,
  access: z.string().min(1),
})

export const AccessDataSchema = z.object({ access: z.string().min(1) })

export type User = z.infer<typeof UserSchema>
export type LoginInput = z.infer<typeof LoginSchema>
export type RegisterInput = z.infer<typeof RegisterSchema>
