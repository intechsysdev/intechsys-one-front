import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, Navigate, useLocation } from 'react-router-dom'
import { motion } from 'motion/react'
import { ArrowLeft, ArrowRight, Eye, EyeOff, KeyRound, Lock, Mail } from 'lucide-react'
import { AuthLayout, ExternalLink } from '@/components/layout/AuthLayout'
import { Button } from '@/components/ui/Button'
import { CodeInput } from '@/components/ui/CodeInput'
import { Input, Switch } from '@/components/ui/Field'
import { ApiError, api } from '@/lib/api'
import { SUPPORT_EMAIL, SUPPORT_URL } from '@/lib/support'
import { useAuth } from '@/providers/AuthProvider'

/** Lo que trae quien llega al login: a dónde volver y, desde la recuperación, su correo. */
type LoginState = { from?: string; email?: string } | null

export function LoginPage() {
  const { status, login, completeTwoFactor } = useAuth()
  const location = useLocation()
  const state = location.state as LoginState
  const [email, setEmail] = useState(state?.email ?? '')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showForgotHelp, setShowForgotHelp] = useState(false)

  // Recuperar por correo solo si el API tiene el correo configurado; si no, la contraseña la
  // restablece un administrador y se explica cómo pedírsela.
  const [recoveryByEmail, setRecoveryByEmail] = useState(false)
  useEffect(() => {
    let active = true
    api
      .get<{ enabled: boolean }>('/auth/password-recovery', { anonymous: true })
      .then((result) => active && setRecoveryByEmail(result.enabled))
      .catch(() => undefined)
    return () => {
      active = false
    }
  }, [])
  const [error, setError] = useState<string>()
  const [submitting, setSubmitting] = useState(false)

  // Segundo paso: la contraseña ya se validó y falta el código de la app.
  const [challenge, setChallenge] = useState<string>()
  const [code, setCode] = useState('')
  const [useRecovery, setUseRecovery] = useState(false)
  const [rememberDevice, setRememberDevice] = useState(false)
  const codeInput = useRef<HTMLInputElement>(null)

  const from = state?.from ?? '/'

  // Llegar al login desde /autorizar significa que una app pidió entrar con One: se dice, para
  // que el usuario no crea que se equivocó de sitio.
  const forApp = from.startsWith('/autorizar')

  if (status === 'authenticated') return <Navigate to={from} replace />

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    void submit(code)
  }

  // El código de la app se verifica solo al completar los seis dígitos; también con el botón.
  const submit = async (twoFactorCode: string) => {
    if (submitting) return
    setError(undefined)
    setSubmitting(true)

    try {
      if (challenge) {
        await completeTwoFactor(email.trim(), challenge, twoFactorCode, rememberDevice)
        return
      }

      const pending = await login(email.trim(), password)
      if (pending) {
        setChallenge(pending.challengeToken)
        setCode('')
        setUseRecovery(false)
      }
    } catch (caught) {
      // La constancia del primer paso dura cinco minutos: vencida, se vuelve a la contraseña.
      if (challenge && caught instanceof ApiError && caught.status === 401 && caught.message.includes('venció')) {
        setChallenge(undefined)
        setPassword('')
      }

      setError(
        caught instanceof ApiError
          ? caught.message
          : 'No se pudo conectar con el servidor. Verifique que el API esté en ejecución.',
      )

      // Código rechazado: se borra para escribir el siguiente sin tener que limpiar los recuadros.
      if (challenge && !useRecovery) {
        setCode('')
        requestAnimationFrame(() => codeInput.current?.focus())
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <AuthLayout>
          <h1 className="text-[1.625rem] leading-tight font-bold tracking-[-0.02em] text-ink sm:text-[1.875rem]">
            {challenge ? 'Verificación en dos pasos' : 'Iniciar sesión'}
          </h1>
          <p className="mt-2 text-[0.9375rem] leading-relaxed text-ink-muted">
            {challenge
              ? useRecovery
                ? 'Escriba uno de sus códigos de recuperación. Cada uno sirve una sola vez.'
                : 'Abra la app de autenticación en su teléfono y escriba el código de seis dígitos.'
              : forApp
                ? 'Bienvenido. Ingrese con su cuenta de One para continuar a la aplicación.'
                : 'Bienvenido. Ingrese con su cuenta corporativa.'}
          </p>

          <form onSubmit={handleSubmit} className="mt-7 flex flex-col gap-[1.125rem]" noValidate>
            {challenge ? (
              <>
                <Switch
                  checked={rememberDevice}
                  onChange={setRememberDevice}
                  label="Recordar este equipo por 30 días"
                  description="No vuelva a pedir el código en este navegador. Úselo solo en un equipo propio."
                />

                {useRecovery ? (
                  <Input
                    key="recuperacion"
                    label="Código de recuperación"
                    autoComplete="one-time-code"
                    autoFocus
                    maxLength={20}
                    required
                    value={code}
                    onChange={(event) => setCode(event.target.value)}
                    placeholder="xxxxx-xxxxx"
                    leading={<KeyRound className="size-4" />}
                    className="h-12 text-[0.9375rem]"
                  />
                ) : (
                  <CodeInput
                    key="app"
                    ref={codeInput}
                    label="Código de la app"
                    autoFocus
                    value={code}
                    onChange={setCode}
                    onComplete={(value) => void submit(value)}
                    disabled={submitting}
                    invalid={Boolean(error)}
                  />
                )}
              </>
            ) : (
              <>
                <Input
                  label="Correo corporativo"
                  type="email"
                  autoComplete="username"
                  required
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="nombre@empresa.com"
                  leading={<Mail className="size-4.5" />}
                  className="h-12 text-[0.9375rem]"
                />

                <div className="flex flex-col gap-2.5">
                  <Input
                    label="Contraseña"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    placeholder="Su contraseña"
                    leading={<Lock className="size-4.5" />}
                    className="h-12 pr-12 text-[0.9375rem]"
                    action={
                      recoveryByEmail ? (
                        // Lleva el correo escrito: no hay que volver a escribirlo.
                        <Link
                          to="/recuperar"
                          state={{ email: email.trim(), from }}
                          className="text-[0.8125rem] font-medium text-accent hover:underline"
                        >
                          ¿Olvidó su contraseña?
                        </Link>
                      ) : (
                        <button
                          type="button"
                          className="text-[0.8125rem] font-medium text-accent hover:underline"
                          aria-expanded={showForgotHelp}
                          aria-controls="ayuda-contrasena"
                          onClick={() => setShowForgotHelp((value) => !value)}
                        >
                          ¿Olvidó su contraseña?
                        </button>
                      )
                    }
                    trailing={
                      <button
                        type="button"
                        onClick={() => setShowPassword((value) => !value)}
                        aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                        aria-pressed={showPassword}
                        className="-mr-1 flex size-10 items-center justify-center rounded-lg text-ink-muted transition-colors hover:bg-inset hover:text-ink"
                      >
                        {showPassword ? <EyeOff className="size-4.5" /> : <Eye className="size-4.5" />}
                      </button>
                    }
                  />

                  {/* Sin correo configurado en el API, la contraseña la restablece un administrador. */}
                  {!recoveryByEmail && showForgotHelp && (
                    <p
                      id="ayuda-contrasena"
                      className="rounded-[10px] border border-line bg-inset px-3.5 py-3 text-[0.8125rem] leading-relaxed text-ink-soft"
                    >
                      La contraseña la restablece un administrador de la plataforma desde Usuarios y le
                      entrega una temporal. Pídasela a quien le dio el acceso, escriba a{' '}
                      <a href={`mailto:${SUPPORT_EMAIL}`} className="font-medium text-accent hover:underline">
                        {SUPPORT_EMAIL}
                      </a>{' '}
                      o abra un caso en el{' '}
                      <ExternalLink href={SUPPORT_URL} className="font-medium text-accent hover:underline">
                        portal de soporte
                      </ExternalLink>
                      .
                    </p>
                  )}
                </div>
              </>
            )}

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
              className="mt-1.5 h-13 w-full rounded-[10px]"
            >
              {challenge ? 'Verificar' : 'Entrar'}
              {!submitting && <ArrowRight className="size-4.5" />}
            </Button>

            {challenge && (
              <div className="flex items-center justify-between gap-3 text-[0.8125rem]">
                <button
                  type="button"
                  className="inline-flex items-center gap-1.5 text-ink-muted hover:text-ink"
                  onClick={() => {
                    setChallenge(undefined)
                    setError(undefined)
                    setPassword('')
                  }}
                >
                  <ArrowLeft className="size-3.5" /> Volver
                </button>
                <button
                  type="button"
                  className="font-medium text-accent hover:underline"
                  onClick={() => {
                    setUseRecovery(!useRecovery)
                    setCode('')
                    setError(undefined)
                  }}
                >
                  {useRecovery ? 'Usar el código de la app' : 'No tengo el teléfono'}
                </button>
              </div>
            )}
          </form>

    </AuthLayout>
  )
}
