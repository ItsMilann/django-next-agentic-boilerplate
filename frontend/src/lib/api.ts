import axios, { AxiosError, type InternalAxiosRequestConfig } from 'axios'
import { z } from 'zod'

import {
  AccessDataSchema,
  AuthDataSchema,
  PaginatedUsersSchema,
  UserSchema,
  type LoginInput,
  type RegisterInput,
} from '@/schemas/user'

const BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:8000'

const envelope = <T extends z.ZodTypeAny>(data: T) =>
  z.object({ success: z.literal(true), message: z.string(), data })

let accessToken: string | null = null
export const setAccessToken = (token: string | null) => {
  accessToken = token
}

const api = axios.create({
  baseURL: `${BASE_URL}/api/v1`,
  headers: { 'Content-Type': 'application/json' },
  withCredentials: true,
  timeout: 15_000,
})

api.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  if (accessToken) config.headers.Authorization = `Bearer ${accessToken}`
  return config
})

let refreshPromise: Promise<string> | null = null

async function refreshAccessToken(): Promise<string> {
  if (!refreshPromise) {
    refreshPromise = api
      .post('/auth/refresh/')
      .then((response) => validated(envelope(AccessDataSchema), response.data).data.access)
      .then((token) => {
        setAccessToken(token)
        return token
      })
      .finally(() => {
        refreshPromise = null
      })
  }
  return refreshPromise
}

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const original = error.config as (InternalAxiosRequestConfig & { _retry?: boolean }) | undefined
    const isAuthEndpoint = original?.url?.includes('/auth/refresh/') ?? false
    if (error.response?.status !== 401 || !original || original._retry || isAuthEndpoint) {
      return Promise.reject(error)
    }

    original._retry = true
    try {
      const token = await refreshAccessToken()
      original.headers.Authorization = `Bearer ${token}`
      return api(original)
    } catch (refreshError) {
      setAccessToken(null)
      if (typeof window !== 'undefined' && window.location.pathname !== '/login') {
        window.location.assign('/login')
      }
      return Promise.reject(refreshError)
    }
  },
)

function validated<T>(schema: z.ZodType<T>, value: unknown): T {
  const result = schema.safeParse(value)
  if (!result.success) {
    console.error('API response validation failed', result.error.flatten())
    throw new Error('Unexpected API response shape')
  }
  return result.data
}

export const authApi = {
  async login(input: LoginInput) {
    const response = await api.post('/auth/login/', input)
    const data = validated(envelope(AuthDataSchema), response.data).data
    setAccessToken(data.access)
    return data
  },
  async register(input: RegisterInput) {
    const response = await api.post('/auth/register/', input)
    const data = validated(envelope(AuthDataSchema), response.data).data
    setAccessToken(data.access)
    return data
  },
  async logout() {
    await api.post('/auth/logout/')
    setAccessToken(null)
  },
  async me() {
    const response = await api.get('/users/me/')
    return validated(envelope(UserSchema), response.data).data
  },
}

export const usersApi = {
  async list(params: Record<string, string | number> = {}) {
    const response = await api.get('/users/', { params })
    return validated(envelope(PaginatedUsersSchema), response.data).data
  },
  async me() {
    return authApi.me()
  },
}

export default api
