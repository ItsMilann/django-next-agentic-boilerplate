import Link from 'next/link'

export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-5xl flex-col justify-center px-6">
      <p className="mb-3 text-sm font-semibold uppercase tracking-[0.25em] text-cyan-400">
        Django + Next.js
      </p>
      <h1 className="max-w-3xl text-5xl font-bold tracking-tight sm:text-7xl">
        A production-minded full-stack foundation.
      </h1>
      <p className="mt-6 max-w-xl text-lg text-slate-300">
        JWT authentication, typed API contracts, background jobs, containers, and CI are wired in.
      </p>
      <div className="mt-10 flex gap-4">
        <Link className="rounded-lg bg-cyan-400 px-5 py-3 font-semibold text-slate-950" href="/register">
          Create account
        </Link>
        <Link className="rounded-lg border border-slate-700 px-5 py-3 font-semibold" href="/login">
          Sign in
        </Link>
      </div>
    </main>
  )
}
