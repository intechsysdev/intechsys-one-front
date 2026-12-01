import { useEffect, useState, type FormEvent } from 'react'
import { Link, Navigate, useLocation } from 'react-router-dom'
import { motion } from 'motion/react'
import { ArrowLeft, ArrowRight, MailCheck, Mail } from 'lucide-react'
import { AuthLayout } from '@/components/layout/AuthLayout'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Field'
import { ApiError, api } from '@/lib/api'
import { useAuth } from '@/providers/AuthProvider'

/** Lo que el API deja entre un correo y el siguiente a la misma cuenta. */
const RESEND_SECONDS = 60

/**
 * "¿Olvidó su contraseña?": pide el correo y el API manda el enlace para crear una nueva. La
 * respuesta es la misma exista o no la cuenta, así que la pantalla tampoco lo distingue.
 */
export function ForgotPasswordPage() {
  const { status } = useAuth()
  const location = useLocation()
  const state = location.state as { email?: string; from?: string } | null

  const [email, setEmail] = useState(state?.email ?? '')
  const [sentTo, setSentTo] = useState<string>()
  const [error, setError] = useState<string>()
  const [submitting, setSubmitting] = useState(false)
  const [wait, setWait] = useState(0)

  useEffect(() => {
    if (wait <= 0) return
    const timer = window.setTimeout(() => setWait((value) => value - 1), 1000)
    return () => window.clearTimeout(timer)
  }, [wait])

  if (status === 'authenticated') return <Navigate to="/perfil" replace />

  const send = async (event?: FormEvent) => {
    event?.preventDefault()
    if (submitting) return

    const value = email.trim()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
      setError('Escriba un correo válido.')
      return
    }

    setError(undefined)
    setSubmitting(true)
    try {
      await api.post('/auth/forgot-password', { email: value }, { anonymous: true })
      setSentTo(value)
      setWait(RESEND_SECONDS)
    } catch (caught) {
      setError(
        caught instanceof ApiError
          ? caught.message
          : 'No se pudo conectar con el servidor. Inténtelo de nuevo en un momento.',
      )
    } finally {
      setSubmitting(false)
    }
  }

  const backToLogin = (
    <Link
      to="/login"
      state={{ email: (sentTo ?? email).trim(), from: state?.from }}
      className="inline-flex items-center gap-1.5 text-[0.875rem] text-ink-muted hover:text-ink"
    >
      <ArrowLeft className="size-4" /> Volver a iniciar sesión
    </Link>
  )

  return (
    <AuthLayout>
      {sentTo ? (
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="flex flex-col">
          <span className="flex size-12 items-center justify-center rounded-2xl bg-accent-soft text-accent">
            <MailCheck className="size-6" aria-hidden />
          </span>
          <h1 className="mt-5 text-[1.625rem] leading-tight font-bold tracking-[-0.02em] text-ink sm:text-[1.875rem]">
            Revise su correo
          </h1>
          <p className="mt-2 text-[0.9375rem] leading-relaxed text-ink-muted" role="status">
            Si <strong className="font-semibold text-ink">{sentTo}</strong> tiene una cuenta en INTECHSYS ONE, le
            enviamos un enlace para crear una contraseña nueva. Vence en una hora y sirve una sola vez.
          </p>

          <ul className="mt-6 flex flex-col gap-2.5 rounded-[12px] border border-line bg-inset px-4 py-3.5 text-[0.8125rem] leading-relaxed text-ink-soft">
            <li>¿No llega? Revise la carpeta de correo no deseado o de promociones.</li>
            <li>Busque un correo de INTECHSYS ONE con el asunto «Restablezca su contraseña».</li>
          </ul>

          <Button
            type="button"
            variant="secondary"
            size="lg"
            className="mt-6 h-12 w-full rounded-[10px]"
            disabled={wait > 0}
            loading={submitting}
            onClick={() => void send()}
          >
            {wait > 0 ? `Reenviar en ${wait} s` : 'Reenviar el correo'}
          </Button>

          <button
            type="button"
            className="mt-3 text-[0.875rem] font-medium text-accent hover:underline"
            onClick={() => {
              setSentTo(undefined)
              setWait(0)
            }}
          >
            Usar otro correo
          </button>

          <div className="mt-7">{backToLogin}</div>
        </motion.div>
      ) : (
        <>
          <h1 className="text-[1.625rem] leading-tight font-bold tracking-[-0.02em] text-ink sm:text-[1.875rem]">
            Recuperar contraseña
          </h1>
          <p className="mt-2 text-[0.9375rem] leading-relaxed text-ink-muted">
            Escriba el correo de su cuenta y le enviaremos un enlace para crear una contraseña nueva.
          </p>

          <form onSubmit={send} className="mt-7 flex flex-col gap-[1.125rem]" noValidate>
            <Input
              label="Correo corporativo"
              type="email"
              autoComplete="username"
              autoFocus
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="nombre@empresa.com"
              leading={<Mail className="size-4.5" />}
              className="h-12 text-[0.9375rem]"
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

            <Button type="submit" variant="primary" size="lg" loading={submitting} className="mt-1.5 h-13 w-full rounded-[10px]">
              Enviar enlace
              {!submitting && <ArrowRight className="size-4.5" />}
            </Button>
          </form>

          <div className="mt-6">{backToLogin}</div>
        </>
      )}
    </AuthLayout>
  )
}
