'use client'

import { useQuery } from '@tanstack/react-query'

import { usersApi } from '@/lib/api'

export const userKeys = {
  all: ['users'] as const,
  list: (filters: Record<string, string | number>) => [...userKeys.all, 'list', filters] as const,
}

export function useUsers(filters: Record<string, string | number> = {}) {
  return useQuery({ queryKey: userKeys.list(filters), queryFn: () => usersApi.list(filters) })
}
