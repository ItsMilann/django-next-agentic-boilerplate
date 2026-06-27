'use client'

import { useAuth, useLogout } from '@/hooks/use-auth'

export default function DashboardPage() {
  const { user } = useAuth()
  const logout = useLogout()

  return (
    <main className="mx-auto max-w-5xl px-6 py-16">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm uppercase tracking-widest text-cyan-400">Dashboard</p>
          <h1 className="mt-2 text-4xl font-bold">Welcome, {user?.first_name}</h1>
        </div>
        <button className="rounded-lg border border-slate-700 px-4 py-2" onClick={() => logout.mutate()} disabled={logout.isPending}>
          Sign out
        </button>
      </div>
    </main>
  )
}
