# Next.js Frontend Reference (App Router)

## App Structure

```
src/app/
├── (auth)/
│   ├── login/page.tsx
│   └── register/page.tsx
├── (dashboard)/
│   ├── layout.tsx          # Protected layout — checks auth
│   └── dashboard/page.tsx
├── layout.tsx              # Root layout
└── providers.tsx           # QueryClient + Auth providers
```

---

## Root Providers

```tsx
// src/app/providers.tsx
'use client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ReactQueryDevtools } from '@tanstack/react-query-devtools'
import { useState } from 'react'

export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 60 * 1000,       // 1 minute
            retry: 1,
            refetchOnWindowFocus: false,
          },
        },
      })
  )

  return (
    <QueryClientProvider client={queryClient}>
      {children}
      <ReactQueryDevtools initialIsOpen={false} />
    </QueryClientProvider>
  )
}
```

```tsx
// src/app/layout.tsx
import { Providers } from './providers'

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  )
}
```

---

## Protected Layout

```tsx
// src/app/(dashboard)/layout.tsx
'use client'
import { useRouter } from 'next/navigation'
import { useEffect } from 'react'
import { useAuth } from '@/hooks/use-auth'

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter()
  const { user, isLoading } = useAuth()

  useEffect(() => {
    if (!isLoading && !user) {
      router.replace('/login')
    }
  }, [user, isLoading, router])

  if (isLoading) return <div>Loading...</div>
  if (!user) return null

  return <main>{children}</main>
}
```

---

## TanStack Query Hooks Pattern

```typescript
// src/hooks/use-users.ts
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { usersApi } from '@/lib/api'
import type { User, CreateUserInput } from '@/types/user'

// Query keys as constants — prevents typos, enables targeted invalidation
export const userKeys = {
  all: ['users'] as const,
  lists: () => [...userKeys.all, 'list'] as const,
  list: (filters: Record<string, unknown>) => [...userKeys.lists(), filters] as const,
  detail: (id: string) => [...userKeys.all, 'detail', id] as const,
  me: () => [...userKeys.all, 'me'] as const,
}

export function useCurrentUser() {
  return useQuery({
    queryKey: userKeys.me(),
    queryFn: () => usersApi.getMe(),
    staleTime: 5 * 60 * 1000,  // 5 minutes for current user
  })
}

export function useUsers(filters = {}) {
  return useQuery({
    queryKey: userKeys.list(filters),
    queryFn: () => usersApi.list(filters),
  })
}

export function useCreateUser() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: CreateUserInput) => usersApi.create(data),
    onSuccess: () => {
      // Invalidate the user list so it refetches
      queryClient.invalidateQueries({ queryKey: userKeys.lists() })
    },
  })
}
```

---

## Auth Hook

```typescript
// src/hooks/use-auth.ts
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { authApi } from '@/lib/api'
import { useRouter } from 'next/navigation'
import type { LoginInput } from '@/types/auth'

export function useAuth() {
  const { data: user, isLoading } = useQuery({
    queryKey: ['auth', 'me'],
    queryFn: () => authApi.me(),
    retry: false,               // Don't retry 401 — user is logged out
    staleTime: 5 * 60 * 1000,
  })
  return { user, isLoading }
}

export function useLogin() {
  const queryClient = useQueryClient()
  const router = useRouter()

  return useMutation({
    mutationFn: (data: LoginInput) => authApi.login(data),
    onSuccess: (response) => {
      // Store access token in memory via query cache
      queryClient.setQueryData(['auth', 'access_token'], response.data.access)
      queryClient.setQueryData(['auth', 'me'], response.data.user)
      router.push('/dashboard')
    },
  })
}

export function useLogout() {
  const queryClient = useQueryClient()
  const router = useRouter()

  return useMutation({
    mutationFn: () => authApi.logout(),
    onSettled: () => {
      queryClient.clear()
      router.replace('/login')
    },
  })
}
```

---

## Page Component Pattern

```tsx
// src/app/(dashboard)/dashboard/page.tsx
'use client'
import { useCurrentUser } from '@/hooks/use-users'

export default function DashboardPage() {
  const { data: user, isLoading, isError } = useCurrentUser()

  if (isLoading) return <div className="p-4 text-gray-500">Loading...</div>
  if (isError) return <div className="p-4 text-red-500">Failed to load user</div>

  return (
    <div className="p-6">
      <h1 className="text-2xl font-semibold text-gray-900">
        Welcome, {user?.first_name}
      </h1>
    </div>
  )
}
```
