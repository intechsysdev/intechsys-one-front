/** A quién escribir si no se puede entrar, dónde abrir un caso y la política de privacidad. */
export const SUPPORT_EMAIL = (import.meta.env.VITE_SUPPORT_EMAIL ?? '').trim() || 'support@intechsyscol.com'
export const SUPPORT_URL =
  (import.meta.env.VITE_SUPPORT_URL ?? '').trim() || 'https://team.support.intechsyscol.com/helpcenter/ISC/'
export const PRIVACY_URL =
  (import.meta.env.VITE_PRIVACY_URL ?? '').trim() || 'https://www.intechsyscol.com/politicas-de-privacidad'
