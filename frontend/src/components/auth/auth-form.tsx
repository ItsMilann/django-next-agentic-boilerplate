'use client'

import type { FormEvent } from 'react'
import { useState } from 'react'
import type { z } from 'zod'

import { useLogin, useRegister } from '@/hooks/use-auth'
import { LoginSchema, RegisterSchema } from '@/schemas/user'

type Mode = 'login' | 'register'

export function AuthForm({ mode }: { mode: Mode }) {
  const login = useLogin()
  const register = useRegister()
  const mutation = mode === 'login' ? login : register
  const [errors, setErrors] = useState<Record<string, string>>({})

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const raw = Object.fromEntries(new FormData(event.currentTarget))
    const schema = mode === 'login' ? LoginSchema : RegisterSchema
    const result = schema.safeParse(raw)
    if (!result.success) {
      const fields = result.error.flatten().fieldErrors
      setErrors(Object.fromEntries(Object.entries(fields).map(([key, value]) => [key, value?.[0] ?? 'Invalid value'])))
      return
    }
    setErrors({})
    if (mode === 'login') login.mutate(result.data as z.infer<typeof LoginSchema>)
    else register.mutate(result.data as z.infer<typeof RegisterSchema>)
  }

  const inputClass = 'w-full rounded-lg border border-slate-700 bg-white px-3 py-2 outline-none focus:ring-2 focus:ring-cyan-400'
  return (
    <form className="space-y-4" onSubmit={submit} noValidate>
      {mode === 'register' && (
        <div className="grid grid-cols-2 gap-3">
          <Field name="first_name" label="First name" error={errors.first_name} className={inputClass} />
          <Field name="last_name" label="Last name" error={errors.last_name} className={inputClass} />
        </div>
      )}
      <Field name="email" label="Email" type="email" error={errors.email} className={inputClass} />
      <Field name="password" label="Password" type="password" error={errors.password} className={inputClass} />
      <button className="w-full rounded-lg bg-cyan-400 px-4 py-2 font-semibold text-slate-950 disabled:opacity-50" disabled={mutation.isPending}>
        {mutation.isPending ? 'Working…' : mode === 'login' ? 'Sign in' : 'Create account'}
      </button>
      {mutation.isError && <p className="text-sm text-red-400">The request failed. Check your details and try again.</p>}
    </form>
  )
}

function Field({ label, error, ...props }: React.InputHTMLAttributes<HTMLInputElement> & { label: string; error?: string | undefined }) {
  return (
    <label className="block text-sm font-medium">
      <span className="mb-1 block">{label}</span>
      <input {...props} />
      {error && <span className="mt-1 block text-xs text-red-400">{error}</span>}
    </label>
  )
}
