import Link from 'next/link'

import { AuthForm } from '@/components/auth/auth-form'

export default function RegisterPage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-6">
      <h1 className="text-3xl font-bold">Create your account</h1>
      <p className="mb-8 mt-2 text-slate-400">Start with a secure production-ready foundation.</p>
      <AuthForm mode="register" />
      <p className="mt-6 text-sm text-slate-400">Already registered? <Link className="text-cyan-400" href="/login">Sign in</Link></p>
    </main>
  )
}
