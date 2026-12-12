import { useState } from 'react'
import logo from '@/assets/axio-logo.png'
import { useSession } from '@/features/auth/sessionContext.js'

// Layout measured from the supplied login screenshot (423 x 699). Everything inside
// the artboard is sized in `em`, and ONE rule on <main> sets the em size, so the
// whole design scales uniformly:
//   font-size = min( width-fit , max( 12px (0.75 scale floor) , min( 16px , height-fit ) ) )
// Large screens: original size, centered. Narrow: always fits the width.
// Short: shrinks down to the 0.75 floor, then the page scrolls (nothing is clipped).
// Margins and heights sit on plain wrapper elements so they use the artboard em.

function describeError(error) {
  if (!error?.isAxiosError) return { general: "Couldn't sign in. Please try again." }
  if (!error.response) return { general: "Couldn't reach the server." }

  const envelope = error.response.data?.error
  const errors = {}

  for (const detail of envelope?.details ?? []) {
    const name = String(detail.field ?? '').split('.').pop().toLowerCase()
    if (name === 'email' || name === 'password') errors[name] ??= detail.message
    else errors.general ??= detail.message
  }

  if (!errors.email && !errors.password && !errors.general) {
    errors.general = envelope?.message ?? "Couldn't sign in. Please try again."
  }
  return errors
}

function EyeIcon({ hidden }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-full w-full"
      aria-hidden="true"
    >
      {hidden ? (
        <>
          <path d="M17.94 17.94A10.07 10.07 0 0 1 12 19c-7 0-11-7-11-7a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 7 11 7a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
          <path d="M1 1l22 22" />
        </>
      ) : (
        <>
          <path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12z" />
          <circle cx="12" cy="12" r="3" />
        </>
      )}
    </svg>
  )
}

function Field({ id, label, type = 'text', value, onChange, autoComplete, error, trailing }) {
  return (
    <div className="relative h-[2.375em]">
      <input
        id={id}
        name={id}
        type={type}
        value={value}
        onChange={onChange}
        placeholder=" "
        autoComplete={autoComplete}
        className="peer block h-full w-full rounded-[.5em] border border-[#e6e6e6] bg-white px-[.92em] text-[.8125em] text-[#232323] outline-none focus:border-[#22c983]"
      />
      <label
        htmlFor={id}
        className="pointer-events-none absolute left-[.75em] top-1/2 -translate-y-1/2 bg-white px-[.3em] text-[.8125em] leading-none text-[#9a9a9a] transition-all peer-focus:top-0 peer-focus:text-[.625em] peer-focus:text-[#22c983] peer-not-placeholder-shown:top-0 peer-not-placeholder-shown:text-[.625em]"
      >
        {label}
      </label>
      {trailing}
      {error && (
        <p
          role="alert"
          className="absolute left-0 top-full mt-[.1em] text-[.6875em] leading-none text-[#e5484d]"
        >
          {error}
        </p>
      )}
    </div>
  )
}

export default function LoginPage() {
  const { signIn } = useSession()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [errors, setErrors] = useState({})
  const [pending, setPending] = useState(false)

  async function handleSubmit(event) {
    event.preventDefault()
    if (pending) return

    setPending(true)
    setErrors({})
    try {
      await signIn(email, password) // on success the route guard moves to the dashboard
    } catch (error) {
      if (error?.code !== 'LOGIN_SUPERSEDED') setErrors(describeError(error))
    } finally {
      setPending(false)
    }
  }

  return (
    <main className="flex min-h-dvh bg-[#f5f5f5] [font-size:min(calc(100dvw/26.3125),max(12px,min(16px,calc(100dvh/42.125))))]">
      <div className="m-auto h-[42.125em] w-[26.3125em] rounded-[.875em] bg-[#5fd8a6] px-[.75em] py-[.5em]">
        <section className="h-full rounded-[.75em] bg-white pl-[3.9375em] pt-[1.375em]">
          {/* Logo: the wordmark part of the supplied logo, unmodified file, cropped by the box */}
          <div className="relative h-[2.8125em] w-[6.125em] overflow-hidden">
            <img
              src={logo}
              alt="Axio ERP"
              className="absolute left-[-1.4567em] top-[-1.339em] w-[9.2644em] max-w-none"
            />
          </div>

          <div className="mt-[3em]">
            <h1 className="text-[1.625em] font-bold leading-[1.2] text-[#232323]">Log in</h1>
          </div>

          <div className="mt-[1.4375em]">
            <p className="text-[.75em] leading-[1.4] text-[#8c8c8c]">
              Please login to continue to your account.
            </p>
          </div>

          <form onSubmit={handleSubmit} noValidate className="mt-[1.4375em] w-[16.625em]">
            <Field
              id="email"
              label="Email"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              autoComplete="username"
              error={errors.email}
            />

            <div className="mt-[.8125em]">
              <Field
                id="password"
                label="Password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                autoComplete="current-password"
                error={errors.password ?? errors.general}
                trailing={
                  <button
                    type="button"
                    onClick={() => setShowPassword((shown) => !shown)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-[.75em] top-1/2 h-[1.25em] w-[1.25em] -translate-y-1/2 text-[#8c8c8c]"
                  >
                    <EyeIcon hidden={!showPassword} />
                  </button>
                }
              />
            </div>

            {/* STATIC: no backend support for "remember me". Looks as designed, never checks. */}
            <div className="mt-[.8125em]">
              <label className="flex h-[1.125em] items-center gap-[.5em] text-[.75em] text-[#232323]">
                <input
                  type="checkbox"
                  aria-disabled="true"
                  onClick={(event) => event.preventDefault()}
                  className="h-[1.1667em] w-[1.1667em] accent-[#22c983]"
                />
                Remember me
              </label>
            </div>

            <div className="mt-[.75em] h-[2.3125em]">
              <button
                type="submit"
                disabled={pending}
                aria-busy={pending}
                className="h-full w-full rounded-[.5em] bg-[#22c983] text-[.8125em] font-semibold text-white"
              >
                Log in
              </button>
            </div>

            {/* STATIC: the backend has no password-reset endpoints. Inert, no link, no handler. */}
            <div className="mt-[.875em] text-center">
              <span aria-disabled="true" className="text-[.75em] text-[#232323] underline">
                Forget password
              </span>
            </div>
          </form>
        </section>
      </div>
    </main>
  )
}
