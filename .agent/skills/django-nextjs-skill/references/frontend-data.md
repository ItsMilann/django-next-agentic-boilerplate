# Frontend Data Layer Reference (Axios + Zod)

## Axios Client with JWT Refresh Interceptor

```typescript
// src/lib/api.ts
import axios, { type AxiosInstance, type InternalAxiosRequestConfig } from 'axios'

const BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:8000'

// In-memory access token store (not localStorage!)
let accessToken: string | null = null
export const setAccessToken = (token: string | null) => { accessToken = token }
export const getAccessToken = () => accessToken

const api: AxiosInstance = axios.create({
  baseURL: `${BASE_URL}/api/v1`,
  headers: { 'Content-Type': 'application/json' },
  withCredentials: true,   // send HttpOnly refresh cookie
})

// Attach access token to every request
api.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  if (accessToken) {
    config.headers.Authorization = `Bearer ${accessToken}`
  }
  return config
})

// Silent refresh on 401
let isRefreshing = false
let failedQueue: Array<{
  resolve: (value: string) => void
  reject: (error: unknown) => void
}> = []

const processQueue = (error: unknown, token: string | null = null) => {
  failedQueue.forEach((prom) => {
    if (error) prom.reject(error)
    else prom.resolve(token!)
  })
  failedQueue = []
}

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config

    if (error.response?.status === 401 && !originalRequest._retry) {
      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject })
        }).then((token) => {
          originalRequest.headers.Authorization = `Bearer ${token}`
          return api(originalRequest)
        })
      }

      originalRequest._retry = true
      isRefreshing = true

      try {
        const { data } = await api.post('/auth/refresh/')
        const newToken = data.data.access
        setAccessToken(newToken)
        processQueue(null, newToken)
        originalRequest.headers.Authorization = `Bearer ${newToken}`
        return api(originalRequest)
      } catch (refreshError) {
        processQueue(refreshError, null)
        setAccessToken(null)
        window.location.href = '/login'
        return Promise.reject(refreshError)
      } finally {
        isRefreshing = false
      }
    }

    return Promise.reject(error)
  }
)

export default api

// --- Resource-specific API functions ---

export const authApi = {
  login: (data: { email: string; password: string }) =>
    api.post('/auth/login/', data).then((r) => r.data),
  register: (data: { email: string; password: string; first_name: string; last_name: string }) =>
    api.post('/auth/register/', data).then((r) => r.data),
  logout: () => api.post('/auth/logout/').then((r) => r.data),
  refresh: () => api.post('/auth/refresh/').then((r) => r.data),
  me: () => api.get('/users/me/').then((r) => r.data.data),
}

export const usersApi = {
  list: (params = {}) => api.get('/users/', { params }).then((r) => r.data.data),
  get: (id: string) => api.get(`/users/${id}/`).then((r) => r.data.data),
  create: (data: unknown) => api.post('/users/', data).then((r) => r.data.data),
  update: (id: string, data: unknown) => api.patch(`/users/${id}/`, data).then((r) => r.data.data),
  delete: (id: string) => api.delete(`/users/${id}/`).then((r) => r.data),
  getMe: () => api.get('/users/me/').then((r) => r.data.data),
}
```

---

## Zod Schemas (Mirror Django Serializers)

```typescript
// src/schemas/user.ts
import { z } from 'zod'

export const UserSchema = z.object({
  id: z.string().uuid(),
  email: z.string().email(),
  first_name: z.string(),
  last_name: z.string(),
  full_name: z.string(),
  created_at: z.string().datetime(),
})

export const CreateUserSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
    .regex(/[0-9]/, 'Password must contain at least one number'),
  first_name: z.string().min(1, 'First name is required').max(150),
  last_name: z.string().min(1, 'Last name is required').max(150),
})

export const LoginSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(1, 'Password is required'),
})

// Paginated API response shape
export const PaginatedResponseSchema = <T extends z.ZodType>(itemSchema: T) =>
  z.object({
    count: z.number(),
    next: z.string().url().nullable(),
    previous: z.string().url().nullable(),
    results: z.array(itemSchema),
  })

export const UserListSchema = PaginatedResponseSchema(UserSchema)

// Types inferred from schemas
export type User = z.infer<typeof UserSchema>
export type CreateUserInput = z.infer<typeof CreateUserSchema>
export type LoginInput = z.infer<typeof LoginSchema>
```

---

## Safe API Response Parsing

```typescript
// Validate API responses with safeParse — never .parse() directly on untrusted data
import { UserSchema, UserListSchema } from '@/schemas/user'

async function getUser(id: string) {
  const response = await api.get(`/users/${id}/`)
  const result = UserSchema.safeParse(response.data.data)

  if (!result.success) {
    console.error('API response validation failed:', result.error.flatten())
    throw new Error('Unexpected API response shape')
  }

  return result.data
}
```

---

## Form Handling with Zod + React

```tsx
// Example: Login form with Zod validation (no form library needed for simple cases)
'use client'
import { useState } from 'react'
import { LoginSchema, type LoginInput } from '@/schemas/user'
import { useLogin } from '@/hooks/use-auth'
import { ZodError } from 'zod'

export function LoginForm() {
  const [errors, setErrors] = useState<Partial<Record<keyof LoginInput, string>>>({})
  const login = useLogin()

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const formData = new FormData(e.currentTarget)
    const raw = Object.fromEntries(formData)

    const result = LoginSchema.safeParse(raw)
    if (!result.success) {
      const fieldErrors = result.error.flatten().fieldErrors
      setErrors({
        email: fieldErrors.email?.[0],
        password: fieldErrors.password?.[0],
      })
      return
    }

    setErrors({})
    login.mutate(result.data)
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <input
          name="email"
          type="email"
          placeholder="Email"
          className="w-full rounded border px-3 py-2"
        />
        {errors.email && <p className="text-sm text-red-500">{errors.email}</p>}
      </div>
      <div>
        <input
          name="password"
          type="password"
          placeholder="Password"
          className="w-full rounded border px-3 py-2"
        />
        {errors.password && <p className="text-sm text-red-500">{errors.password}</p>}
      </div>
      <button
        type="submit"
        disabled={login.isPending}
        className="w-full rounded bg-blue-600 px-4 py-2 text-white disabled:opacity-50"
      >
        {login.isPending ? 'Signing in…' : 'Sign in'}
      </button>
      {login.isError && (
        <p className="text-sm text-red-500">Invalid email or password.</p>
      )}
    </form>
  )
}
```

---

## Environment Variables

```bash
# frontend/.env.local
NEXT_PUBLIC_API_URL=http://localhost:8000

# frontend/.env.production
NEXT_PUBLIC_API_URL=https://api.yourdomain.com
```
