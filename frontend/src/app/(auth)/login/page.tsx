import Link from 'next/link'

import { AuthForm } from '@/components/auth/auth-form'

export default function LoginPage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-6">
      <h1 className="text-3xl font-bold">Welcome back</h1>
      <p className="mb-8 mt-2 text-slate-400">Sign in to continue.</p>
      <AuthForm mode="login" />
      <p className="mt-6 text-sm text-slate-400">New here? <Link className="text-cyan-400" href="/register">Create an account</Link></p>
    </main>
  )
}
