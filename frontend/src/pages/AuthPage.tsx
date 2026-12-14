import { useMutation } from '@tanstack/react-query'
import { useState, type FormEvent, type ReactNode } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router'
import { ApiError } from '../lib/api'
import { login, register, safeNext } from '../lib/auth'
import type { MessageKey } from '../lib/i18n'
import { useI18n } from '../lib/useI18n'
import { useAuthStore, useIsLoggedIn } from '../stores/authStore'
import { useDocumentTitle } from '../lib/useDocumentTitle'

/** Server error -> message key. Field violations (422) are shown next to the fields instead. */
function errorKey(error: unknown, mode: 'login' | 'register'): MessageKey {
  if (!(error instanceof ApiError)) return 'error.generic'
  if (error.status === 401 && mode === 'login') return 'auth.invalidCredentials'
  if (error.status === 429) return 'auth.tooManyAttempts'
  if (error.status === 409) return 'auth.emailTaken'
  if (error.status === 422) return 'auth.checkFields'
  return error.isUnavailable ? 'error.unavailable' : 'error.generic'
}

/** /login and /register: same form, different endpoint and wording. */
export function AuthPage({ mode }: { mode: 'login' | 'register' }) {
  const { t } = useI18n()
  useDocumentTitle(t(mode === 'login' ? 'auth.loginTitle' : 'auth.registerTitle'))
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const next = safeNext(params.get('next'))
  const loggedIn = useIsLoggedIn()
  const setSession = useAuthStore((s) => s.setSession)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')

  const submit = useMutation({
    mutationFn: () => (mode === 'login' ? login : register)({ email: email.trim(), password }),
    onSuccess: (session) => {
      setSession(session)
      navigate(next, { replace: true })
    },
  })

  if (loggedIn && !submit.isSuccess) return <Navigate to={next} replace />

  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (!submit.isPending) submit.mutate()
  }

  const violations =
    submit.error instanceof ApiError && submit.error.status === 422
      ? ((submit.error.details as { violations?: Record<string, string> }).violations ?? {})
      : {}
  const otherMode = mode === 'login' ? 'register' : 'login'
  const keepNext = params.get('next') ? `?next=${encodeURIComponent(next)}` : ''

  return (
    <div className="mx-auto max-w-md">
      <h1 className="text-3xl font-extrabold">{t(mode === 'login' ? 'auth.loginTitle' : 'auth.registerTitle')}</h1>
      {params.get('next') && mode === 'login' && <p className="mt-2 text-muted">{t('auth.loginRequired')}</p>}

      <form onSubmit={onSubmit} className="mt-6 space-y-5 bg-surface p-6">
        {submit.isError && (
          <p role="alert" className="border-l-4 border-danger bg-danger/10 p-3 text-sm">
            {t(errorKey(submit.error, mode))}
          </p>
        )}

        <Field label={t('auth.email')} error={violations.email}>
          <input
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            maxLength={180}
            aria-invalid={violations.email ? true : undefined}
            className="input"
          />
        </Field>

        <Field label={t('auth.password')} hint={mode === 'register' ? t('auth.passwordHint') : undefined} error={violations.password}>
          <input
            type="password"
            required
            minLength={mode === 'register' ? 8 : undefined}
            maxLength={128}
            autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            aria-invalid={violations.password ? true : undefined}
            className="input"
          />
        </Field>

        <button type="submit" disabled={submit.isPending} className="btn-primary w-full disabled:opacity-60">
          {submit.isPending ? t('auth.submitting') : t(mode === 'login' ? 'auth.loginSubmit' : 'auth.registerSubmit')}
        </button>
      </form>

      <p className="mt-6 text-center text-muted">
        {t(mode === 'login' ? 'auth.noAccount' : 'auth.haveAccount')}{' '}
        <Link to={`/${otherMode}${keepNext}`} className="font-bold text-accent hover:underline">
          {t(mode === 'login' ? 'auth.createAccount' : 'auth.logIn')}
        </Link>
      </p>
    </div>
  )
}

function Field({ label, hint, error, children }: { label: string; hint?: string; error?: string; children: ReactNode }) {
  return (
    <label className="block space-y-1.5">
      <span className="text-sm font-bold">{label}</span>
      {children}
      {error ? <span className="block text-sm text-danger">{error}</span> : hint && <span className="block text-sm text-muted">{hint}</span>}
    </label>
  )
}
