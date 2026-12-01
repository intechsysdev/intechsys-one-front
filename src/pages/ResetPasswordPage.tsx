import { useState, type FormEvent, type ReactNode } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { motion } from 'motion/react'
import { ArrowRight, Check, CircleCheck, Eye, EyeOff, Lock, Unlink } from 'lucide-react'
import { AuthLayout } from '@/components/layout/AuthLayout'
import { Button, LinkButton } from '@/components/ui/Button'
import { Input } from '@/components/ui/Field'
import { ApiError, api } from '@/lib/api'
import { cn } from '@/lib/utils'
import { useAuth } from '@/providers/AuthProvider'

/** Las reglas de contraseña de One (Identity): se muestran mientras se escribe. */
const RULES = [
  { label: '10 caracteres o más', test: (value: string) => value.length >= 10 },
  { label: 'Una mayúscula', test: (value: string) => /[A-ZÁÉÍÓÚÑ]/.test(value) },
  { label: 'Una minúscula', test: (value: string) => /[a-záéíóúñ]/.test(value) },
  { label: 'Un número', test: (value: string) => /\d/.test(value) },
  { label: 'Un símbolo (! # $ %…)', test: (value: string) => /[^A-Za-z0-9]/.test(value) },
]

/**
 * El enlace del correo trae el correo y el código en el fragmento (#correo=…&codigo=…): el
 * navegador no lo manda al servidor. Se lee una vez y se quita de la barra de direcciones para que
 * no quede en el historial.
 */
let linkFromEmail: { email: string; token: string } | null = null

function readLink(): { email: string; token: string } | null {
  // Se guarda fuera de React: en modo estricto el inicializador corre dos veces y la segunda ya
  // no encontraría el fragmento, que la primera borró.
  if (window.location.hash) {
    const params = new URLSearchParams(window.location.hash.slice(1))
    const email = params.get('correo')?.trim()
    const token = params.get('codigo')?.trim()
    linkFromEmail = email && token ? { email, token } : null
    window.history.replaceState(null, '', window.location.pathname)
  }
  return linkFromEmail
}

/** "Crear contraseña nueva": la página a la que lleva el enlace del correo. */
export function ResetPasswordPage() {
  const { status } = useAuth()
  const [link] = useState(readLink)
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [show, setShow] = useState(false)
  const [error, setError] = useState<string>()
  const [expired, setExpired] = useState(false)
  const [done, setDone] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  if (status === 'authenticated' && !done) return <Navigate to="/perfil" replace />

  const passed = RULES.map((rule) => rule.test(password))
  const valid = passed.every(Boolean)
  const mismatch = confirm.length > 0 && password !== confirm

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (!link || submitting) return
    if (!valid) {
      setError('La contraseña todavía no cumple todos los requisitos.')
      return
    }
    if (password !== confirm) {
      setError('Las contraseñas no coinciden.')
      return
    }

    setError(undefined)
    setSubmitting(true)
    try {
      await api.post('/auth/reset-password', { email: link.email, token: link.token, newPassword: password }, { anonymous: true })
      setDone(true)
    } catch (caught) {
      if (caught instanceof ApiError && caught.message.includes('enlace')) {
        setExpired(true)
      } else if (caught instanceof ApiError) {
        const details = Object.values(caught.fieldErrors ?? {}).flat()
        setError(details.length > 0 ? details.join(' ') : caught.message)
      } else {
        setError('No se pudo conectar con el servidor. Inténtelo de nuevo en un momento.')
      }
    } finally {
      setSubmitting(false)
    }
  }

  // Sin código en el enlace, o ya vencido o usado: se ofrece pedir otro.
  if (!link || expired) {
    return (
      <AuthLayout>
        <StateIcon tone="critical">
          <Unlink className="size-6" aria-hidden />
        </StateIcon>
        <h1 className="mt-5 text-[1.625rem] leading-tight font-bold tracking-[-0.02em] text-ink sm:text-[1.875rem]">
          El enlace ya no sirve
        </h1>
        <p className="mt-2 text-[0.9375rem] leading-relaxed text-ink-muted">
          {link
            ? 'El enlace venció o ya se usó. Cada enlace dura una hora y sirve una sola vez.'
            : 'Abra el enlace completo que le llegó al correo. Si lo copió, verifique que no falte ninguna parte.'}
        </p>
        <LinkButton to="/recuperar" state={{ email: link?.email }} variant="primary" size="lg" className="mt-7 h-13 w-full rounded-[10px]">
          Pedir un enlace nuevo
          <ArrowRight className="size-4.5" />
        </LinkButton>
        <Link to="/login" className="mt-5 block text-center text-[0.875rem] text-ink-muted hover:text-ink">
          Volver a iniciar sesión
        </Link>
      </AuthLayout>
    )
  }

  if (done) {
    return (
      <AuthLayout>
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
          <StateIcon tone="positive">
            <CircleCheck className="size-6" aria-hidden />
          </StateIcon>
          <h1 className="mt-5 text-[1.625rem] leading-tight font-bold tracking-[-0.02em] text-ink sm:text-[1.875rem]">
            Contraseña actualizada
          </h1>
          <p className="mt-2 text-[0.9375rem] leading-relaxed text-ink-muted" role="status">
            Ya puede iniciar sesión con su contraseña nueva. Por seguridad cerramos las sesiones que tenía abiertas en
            otros equipos.
          </p>
          <LinkButton to="/login" state={{ email: link.email }} variant="primary" size="lg" className="mt-7 h-13 w-full rounded-[10px]">
            Iniciar sesión
            <ArrowRight className="size-4.5" />
          </LinkButton>
        </motion.div>
      </AuthLayout>
    )
  }

  return (
    <AuthLayout>
      <h1 className="text-[1.625rem] leading-tight font-bold tracking-[-0.02em] text-ink sm:text-[1.875rem]">
        Crear contraseña nueva
      </h1>
      <p className="mt-2 text-[0.9375rem] leading-relaxed text-ink-muted">
        Para la cuenta <strong className="font-semibold break-all text-ink">{link.email}</strong>.
      </p>

      <form onSubmit={submit} className="mt-7 flex flex-col gap-[1.125rem]" noValidate>
        {/* El correo en un campo oculto: así el gestor de contraseñas sabe de qué cuenta es. */}
        <input type="email" autoComplete="username" value={link.email} readOnly hidden />

        <div className="flex flex-col gap-3">
          <Input
            label="Contraseña nueva"
            type={show ? 'text' : 'password'}
            autoComplete="new-password"
            autoFocus
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            leading={<Lock className="size-4.5" />}
            className="h-12 pr-12 text-[0.9375rem]"
            trailing={
              <button
                type="button"
                onClick={() => setShow((value) => !value)}
                aria-label={show ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                aria-pressed={show}
                className="-mr-1 flex size-10 items-center justify-center rounded-lg text-ink-muted transition-colors hover:bg-inset hover:text-ink"
              >
                {show ? <EyeOff className="size-4.5" /> : <Eye className="size-4.5" />}
              </button>
            }
          />

          <ul className="grid grid-cols-1 gap-x-4 gap-y-1.5 min-[420px]:grid-cols-2" aria-label="Requisitos de la contraseña">
            {RULES.map((rule, index) => (
              <li
                key={rule.label}
                className={cn(
                  'flex items-center gap-2 text-[0.8125rem] transition-colors',
                  passed[index] ? 'text-positive' : 'text-ink-muted',
                )}
              >
                <span
                  className={cn(
                    'flex size-4 shrink-0 items-center justify-center rounded-full border transition-colors',
                    passed[index] ? 'border-positive bg-positive text-white' : 'border-line-strong',
                  )}
                  aria-hidden
                >
                  {passed[index] && <Check className="size-3" strokeWidth={3} />}
                </span>
                {rule.label}
                <span className="sr-only">{passed[index] ? ': cumplido' : ': pendiente'}</span>
              </li>
            ))}
          </ul>
        </div>

        <Input
          label="Repetir contraseña"
          type={show ? 'text' : 'password'}
          autoComplete="new-password"
          required
          value={confirm}
          onChange={(event) => setConfirm(event.target.value)}
          leading={<Lock className="size-4.5" />}
          className="h-12 text-[0.9375rem]"
          error={mismatch ? 'Las contraseñas no coinciden.' : undefined}
        />

        {error && (
          <motion.p
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            role="alert"
            className="rounded-[10px] border border-critical/40 bg-critical-soft px-3.5 py-2.5 text-[0.8125rem] text-critical"
          >
            {error}
          </motion.p>
        )}

        <Button
          type="submit"
          variant="primary"
          size="lg"
          loading={submitting}
          disabled={!valid || mismatch || confirm.length === 0}
          className="mt-1.5 h-13 w-full rounded-[10px]"
        >
          Guardar contraseña
          {!submitting && <ArrowRight className="size-4.5" />}
        </Button>
      </form>
    </AuthLayout>
  )
}

function StateIcon({ tone, children }: { tone: 'positive' | 'critical'; children: ReactNode }) {
  return (
    <span
      className={cn(
        'flex size-12 items-center justify-center rounded-2xl',
        tone === 'positive' ? 'bg-positive-soft text-positive' : 'bg-critical-soft text-critical',
      )}
    >
      {children}
    </span>
  )
}
