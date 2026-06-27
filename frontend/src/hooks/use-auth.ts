'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useRouter } from 'next/navigation'

import { authApi } from '@/lib/api'
import type { LoginInput, RegisterInput } from '@/schemas/user'

export const authKeys = { me: ['auth', 'me'] as const }

export function useAuth() {
  const query = useQuery({
    queryKey: authKeys.me,
    queryFn: authApi.me,
    retry: false,
    staleTime: 5 * 60_000,
  })
  return { user: query.data, isLoading: query.isLoading, isError: query.isError }
}

function useAuthMutation<T>(mutationFn: (input: T) => ReturnType<typeof authApi.login>) {
  const queryClient = useQueryClient()
  const router = useRouter()
  return useMutation({
    mutationFn,
    onSuccess: ({ user }) => {
      queryClient.setQueryData(authKeys.me, user)
      router.replace('/dashboard')
    },
  })
}

export function useLogin() {
  return useAuthMutation<LoginInput>(authApi.login)
}

export function useRegister() {
  return useAuthMutation<RegisterInput>(authApi.register)
}

export function useLogout() {
  const queryClient = useQueryClient()
  const router = useRouter()
  return useMutation({
    mutationFn: authApi.logout,
    onSettled: () => {
      queryClient.clear()
      router.replace('/login')
    },
  })
}
