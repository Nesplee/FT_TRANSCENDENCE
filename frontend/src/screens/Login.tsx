import { useEffect, useRef, useState } from "react"
import { RpgButton } from "../components/ui/RpgButton"
import { RpgInput } from "../components/ui/RpgInput"
import { Panel } from "../components/ui/Panel"
import { MuteButton } from "../components/ui/MuteButton"
import { FormError } from "../components/ui/FormError"
import { ButtonRow } from "../components/ui/ButtonRow"
import { OptionsModal } from "../modals/OptionsModal"

const NOTICE = "my-1 text-center font-pixel text-[8px] leading-[1.8] text-gold-bright wrap-anywhere"
const HINT = "m-0 text-center font-pixel text-[8px] leading-[1.8] text-gold-text/60 wrap-anywhere"
const CODE_INPUT = "text-center tracking-[0.4em]"
const HINT_LINK = "text-gold-bright underline decoration-gold-dim transition-colors hover:text-white"

const validatePassword = (pass: string) => {
  if (pass.length < 10)
    return "Password must be at least 10 characters long."
  if (new TextEncoder().encode(pass).length > 72) //bcrypt limit > 72 bytes
    return "Password must be at most 72 characters long."
  if (!/[A-Z]/.test(pass)) 
    return "Password must contain at least one uppercase letter."
  if (!/[0-9]/.test(pass)) 
    return "Password must contain at least one number."

  return null
}

const validateUsername = (name: string) => {
  if (/\s/.test(name)) 
    return "Username cannot contain spaces."
  if (!/^[A-Za-z0-9_.-]{3,15}$/.test(name)) 
    return 'Username must be 3 to 15 characters: letters, digits, "_", "-" or ".".'

  return null
}

/** screens tables in Login Pages */
type Mode = 'login' | 'login-code' | 'register' | 'verify' | 'forgot' | 'reset'

const TITLES: Record<Mode, string> = {
  login:    "Login",
  'login-code': "Login code",
  register: "Register",
  verify:   "Verification",
  forgot:   "Forgot password",
  reset:    "New password",
}

const RESEND_COOLDOWN_S = 60

// Étape en cours, email et fin du compte à rebours "Resend", gardés en
// sessionStorage : un F5 en pleine vérification ou en plein "Forgot password"
// revient sur le même écran. Jamais les mots de passe ni le code.
const FORM_KEY = "login-form"

type SavedForm = { mode: Mode; email: string; resendAt: number }

function readSavedForm(): SavedForm | null {
  try {
    const saved = JSON.parse(sessionStorage.getItem(FORM_KEY) ?? "null")
    if (!saved || typeof saved.mode !== "string" || !(saved.mode in TITLES)) return null
    // Le mot de passe n'est jamais gardé : après un F5, impossible de redemander
    // un code de login, on repart de l'écran Login.
    return saved.mode === 'login-code' ? { ...saved, mode: 'login' } : saved
  } catch {
    return null
  }
}

// Formulaire terminé (connecté) ou abandonné (retour à l'accueil) : le
// prochain passage repart de l'écran Login.
function clearSavedForm() {
  sessionStorage.removeItem(FORM_KEY)
}
const NETWORK_ERROR = "Could not reach the server. Please try again."

const GITHUB_ERROR_MESSAGES: Record<string, string> = {
  invalid_state: "GitHub login failed, please try again.",
  no_matching_account: "We couldn't verify your GitHub email. Make sure it's marked as verified on GitHub, or your existing account isn't verified yet.",
  github_unavailable: "GitHub is temporarily unavailable, please try again later.",
  github_not_configured: "GitHub login is not configured on this server (missing GitHub keys in the host's .env).",
  already_connected: "This account is already connected elsewhere.",
  no_account: "No account linked to this GitHub. Use \"Create account with GitHub\" first.",
  account_exists: "An account already exists for this GitHub. Use \"Login with GitHub\" instead.",
}
const VERIFY_ERROR_MESSAGES: Record<string, string> = {
  invalid:  "Incorrect code. If your account is already verified, just log in.",
  expired:  "This code has expired. Request a new one.",
  too_many: "Too many attempts. Request a new code.",
}
const RESET_ERROR_MESSAGES: Record<string, string> = {
  invalid:  "Incorrect code.",
  expired:  "This code has expired. Request a new one.",
  too_many: "Too many attempts. Request a new code.",
}

export function Login({
  onLogin,
  onBack,
  audioRef,
  muted,
  toggleMute,
}: {
  onLogin:    () => void
  onBack:     () => void
  audioRef:   React.RefObject<HTMLAudioElement | null>
  muted:      boolean
  toggleMute: () => void
}) {
  const [saved] = useState(readSavedForm)
  const [mode, setMode] = useState<Mode>(saved?.mode ?? 'login')
  const [showOptions, setShowOptions] = useState(false)
  const [loginIdentifier, setLoginIdentifier] = useState('')
  const [username, setUsername] = useState('')
  const [email, setEmail] = useState(saved?.email ?? '')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const [cooldown, setCooldown] = useState(() =>
    Math.max(0, Math.ceil(((saved?.resendAt ?? 0) - Date.now()) / 1000)))

  useEffect(() => {
    const form: SavedForm = { mode, email, resendAt: Date.now() + cooldown * 1000 }
    sessionStorage.setItem(FORM_KEY, JSON.stringify(form))
  }, [mode, email, cooldown])

  useEffect(() => {
    if (cooldown <= 0) return
    const t = setTimeout(() => setCooldown(c => c - 1), 1000)
    return () => clearTimeout(t)
  }, [cooldown])

  const goTo = (next: Mode) => {
    setMode(next)
    setError('')
    setNotice('')
  }

  // Envoi du formulaire de login. preventDefault empêche le rechargement natif de la page.
  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault()
    sendLogin()
  }

  // Envoie email + mot de passe. Sert aussi au "Resend code" de l'écran 2FA :
  // un nouveau code de login exige de redonner le mot de passe.
  const sendLogin = async () => {
    setError(''); setNotice('')
    if (!loginIdentifier.trim() || !password) return setError("Email and password are required.")
    setBusy(true)
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: loginIdentifier, password })
      })
      const data = await res.json()

      // Account not verified
      if (!res.ok || data.error) {
        if (data.error === 'Not verified yet') {
          setEmail(loginIdentifier)
          setMode('verify')
          setError('')
          return setNotice("This account is not verified yet.")
        }
        return setError(data.error ?? "Login failed.")
      }
      // 2FA : mot de passe correct, le JWT viendra avec le code reçu par e-mail.
      setEmail(data.email)
      setCode('')
      setMode('login-code')
      if (data.retryIn > 0) {
        setCooldown(data.retryIn)
        setNotice("A code was already sent. Check your inbox.")
      } else {
        setCooldown(RESEND_COOLDOWN_S)
        setNotice("A login code was sent to your email.")
      }
    } catch {
      setError(NETWORK_ERROR)
    } finally {
      setBusy(false)
    }
  }

  const githubNonceRef = useRef<string | null>(null)

  // 16 octets aléatoires sûrs (pas randomUUID : indisponible en HTTP, voir lib/id.ts).
  const generateNonce = (): string =>
    Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, '0')).join('')

  const handleGithubAuth = (intent: 'login' | 'signup') => {
    setError('')
    githubNonceRef.current = generateNonce()
    window.open(`/api/auth/github?nonce=${encodeURIComponent(githubNonceRef.current)}&intent=${intent}`, 'github-oauth', 'width=600,height=700')
  }

  // Result of popup OAuth : and verify nonce
  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) 
        return
      if (event.data?.type !== "github-oauth-result") 
        return
      if (!githubNonceRef.current || event.data.nonce !== githubNonceRef.current) return
      githubNonceRef.current = null // usage unique

      if (event.data.status === "ok") {
        clearSavedForm()
        onLogin()
        return
      }

      const message = GITHUB_ERROR_MESSAGES[event.data.error]
      if (message) setError(message)
    }

    window.addEventListener("message", handleMessage)
    return () => window.removeEventListener("message", handleMessage)
  }, [onLogin])


  //--- Register ---
  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(''); setNotice('')

    if (password !== confirmPassword) 
      return setError("Passwords do not match.")
    
    const passError = validatePassword(password)
    if (passError) 
      return setError(passError)

    if (!username || !email) 
      return setError("Username and Email are required.")
    const nameError = validateUsername(username)
    if (nameError) 
      return setError(nameError)

    setBusy(true)

    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, email, password })
      })

      const data = await res.json()
      if (!res.ok || data.error)
        return setError(data.error ?? "Registration failed.")

      setPassword('')
      setConfirmPassword('')
      setMode('verify')
      setCooldown(RESEND_COOLDOWN_S)
      setNotice("Account created!")
    } catch {
      setError(NETWORK_ERROR)
    } finally {
      setBusy(false)
    }
  }

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(''); setNotice('')
    if (code.length !== 6) return setError("The code is 6 digits.")

    setBusy(true)
    try {
      const res = await fetch('/api/auth/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, code })
      })
      const data = await res.json()
      if (!res.ok || data.error)
        return setError(VERIFY_ERROR_MESSAGES[data.error] ?? data.error ?? "Verification failed.")
      clearSavedForm()
      onLogin()
    } catch {
      setError(NETWORK_ERROR)
    } finally {
      setBusy(false)
    }
  }

  const handleLoginCode = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(''); setNotice('')
    if (code.length !== 6) return setError("The code is 6 digits.")

    setBusy(true)
    try {
      const res = await fetch('/api/auth/login/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, code })
      })
      const data = await res.json()
      if (!res.ok || data.error)
        return setError(RESET_ERROR_MESSAGES[data.error] ?? data.error ?? "Login failed.")
      clearSavedForm()
      onLogin()
    } catch {
      setError(NETWORK_ERROR)
    } finally {
      setBusy(false)
    }
  }

  const handleResend = async () => {
    setError(''); setNotice('')
    setBusy(true)
    try {
      const res = await fetch('/api/auth/resend', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email })
      })
      const data = await res.json()

      if (data.retryIn > 0) {
        setCooldown(data.retryIn)
        setError(`Wait ${data.retryIn}s before requesting a new code.`)
      } else if (!res.ok || data.error) {
        setError(data.error ?? "Could not resend the code.")
      } else {
        setCooldown(RESEND_COOLDOWN_S)
        setNotice("A new code is on its way.")
      }
    } catch {
      setError(NETWORK_ERROR)
    } finally {
      setBusy(false)
    }
  }

  const requestResetCode = async () => {
    setError(''); setNotice('')
    if (!email.trim()) return setError("Email is required.")
    setBusy(true)
    try {
      const res = await fetch('/api/auth/forgot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email })
      })
      const data = await res.json()

      if (data.retryIn > 0) {
        setCooldown(data.retryIn)
        setMode('reset')
        setError(`Wait ${data.retryIn}s before requesting a new code.`)
      } else if (!res.ok || data.error) {
        setError(data.error ?? "Could not send the code.")
      } else {
        if (mode === 'reset') 
          setNotice("A new code is on its way.")
        setCooldown(RESEND_COOLDOWN_S)
        setMode('reset')
      }
    } catch {
      setError(NETWORK_ERROR)
    } finally {
      setBusy(false)
    }
  }

  const handleForgot = (e: React.FormEvent) => {
    e.preventDefault()
    requestResetCode()
  }

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(''); setNotice('')
    if (code.length !== 6) 
      return setError("The code is 6 digits.")
    if (password !== confirmPassword) 
      return setError("Passwords do not match.")

    const passError = validatePassword(password)
    if (passError)
      return setError(passError)

    setBusy(true)
    try {
      const res = await fetch('/api/auth/reset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, code, password })
      })
      const data = await res.json()
      if (!res.ok || data.error)
        return setError(RESET_ERROR_MESSAGES[data.error] ?? data.error ?? "Could not reset the password.")

      // Nouveau mot de passe enregistré : le serveur pose le cookie, connecté directement.
      clearSavedForm()
      onLogin()
    } catch {
      setError(NETWORK_ERROR)
    } finally {
      setBusy(false)
    }
  }

  const backToLogin = () => {
    setCode(''); setPassword(''); setConfirmPassword(''); setCooldown(0)
    goTo('login')
  }

  return (
    <div className="relative flex h-[100cqh] w-[100cqw] flex-col items-center justify-start overflow-x-hidden overflow-y-auto py-4">
      <div className="absolute top-[2cqh] left-[2cqw] z-20">
        <RpgButton variant="default" size="xs" onClick={() => { clearSavedForm(); onBack() }}>Back to Home</RpgButton>
      </div>

      <div className="absolute top-[2cqh] right-[2cqw] z-20 flex items-center gap-2">
        <MuteButton muted={muted} toggleMute={toggleMute} />
      </div>

      <div className="relative z-1 my-auto flex flex-col items-center gap-[clamp(20px,3cqmin,32px)]">
        <img src="/title.png" alt="ZELDOU" className="h-auto w-[min(60cqw,400px,40cqh)] [filter:drop-shadow(0_0_28px_rgb(200_170_80/0.4))_drop-shadow(0_2px_8px_rgb(0_0_0/0.8))]" />

        <Panel title={TITLES[mode]} maxWidthPx={520}>
          {mode === 'forgot' ? (
            <form className="contents" onSubmit={handleForgot}>
              <p className={HINT}>Enter your email, we will send you a reset code.</p>
              <RpgInput type="email" name="email" autoComplete="email" placeholder="Email" value={email} onChange={e => setEmail(e.target.value)} />
              {error && <FormError>{error}</FormError>}
              <RpgButton type="submit" disabled={busy}>{busy ? 'Sending…' : 'Send code'}</RpgButton>
              <RpgButton type="button" onClick={backToLogin}>Back to Login</RpgButton>
            </form>
          ) : mode === 'reset' ? (
            <form className="contents" onSubmit={handleReset}>
              <p className={HINT}>Enter the code sent to <span className="text-gold-bright">{email}</span> and choose a new password.</p>
              <RpgInput
                type="text"
                name="code"
                autoComplete="one-time-code"
                inputMode="numeric"
                placeholder="6-digit code"
                className={CODE_INPUT}
                value={code}
                onChange={e => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              />
              <RpgInput type="password" name="new-password" autoComplete="new-password" placeholder="New password" value={password} onChange={e => setPassword(e.target.value)} />
              <RpgInput type="password" name="confirm-password" autoComplete="new-password" placeholder="Confirm new password" value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} />
              {notice && <p className={NOTICE}>{notice}</p>}
              {error && <FormError>{error}</FormError>}
              <RpgButton type="submit" disabled={busy || code.length !== 6}>
                {busy ? 'Saving…' : 'Save password'}
              </RpgButton>
              <ButtonRow>
                <RpgButton type="button" disabled={busy || cooldown > 0} onClick={requestResetCode}>
                  {cooldown > 0 ? `Resend (${cooldown}s)` : 'Resend code'}
                </RpgButton>
                <RpgButton type="button" onClick={backToLogin}>Back to Login</RpgButton>
              </ButtonRow>
            </form>
          ) : mode === 'login-code' ? (
            <form className="contents" onSubmit={handleLoginCode}>
              <p className={HINT}>Enter the code sent to <span className="text-gold-bright">{email}</span> to log in.</p>
              <RpgInput
                type="text"
                name="code"
                autoComplete="one-time-code"
                inputMode="numeric"
                placeholder="6-digit code"
                className={CODE_INPUT}
                value={code}
                onChange={e => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              />
              {notice && <p className={NOTICE}>{notice}</p>}
              {error && <FormError>{error}</FormError>}
              <RpgButton type="submit" disabled={busy || code.length !== 6}>
                {busy ? 'Logging in…' : 'Login'}
              </RpgButton>
              <ButtonRow>
                <RpgButton type="button" disabled={busy || cooldown > 0} onClick={sendLogin}>
                  {cooldown > 0 ? `Resend (${cooldown}s)` : 'Resend code'}
                </RpgButton>
                <RpgButton type="button" onClick={backToLogin}>Back to Login</RpgButton>
              </ButtonRow>
            </form>
          ) : mode === 'verify' ? (
            <form className="contents" onSubmit={handleVerify}>
              <p className={HINT}>Enter the code sent to <span className="text-gold-bright">{email}</span> to activate your account.</p>
              <RpgInput
                type="text"
                name="code"
                autoComplete="one-time-code"
                inputMode="numeric"
                placeholder="6-digit code"
                className={CODE_INPUT}
                value={code}
                onChange={e => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              />
              {notice && <p className={NOTICE}>{notice}</p>}
              {error && <FormError>{error}</FormError>}
              <RpgButton type="submit" disabled={busy || code.length !== 6}>
                {busy ? 'Verifying…' : 'Verify'}
              </RpgButton>
              <ButtonRow>
                <RpgButton type="button" disabled={busy || cooldown > 0} onClick={handleResend}>
                  {cooldown > 0 ? `Resend (${cooldown}s)` : 'Resend code'}
                </RpgButton>
                <RpgButton type="button" onClick={backToLogin}>Back to Login</RpgButton>
              </ButtonRow>
            </form>
          ) : mode === 'register' ? (
            <form className="contents" onSubmit={handleRegister}>
              <RpgInput type="email" name="email" autoComplete="email" placeholder="Email" value={email} onChange={e => setEmail(e.target.value)} />
              <RpgInput type="text" name="username" autoComplete="username" placeholder="Username" value={username} onChange={e => setUsername(e.target.value.replace(/\s/g, ''))} />
              <RpgInput type="password" name="new-password" autoComplete="new-password" placeholder="Password" value={password} onChange={e => setPassword(e.target.value)} />
              <RpgInput type="password" name="confirm-password" autoComplete="new-password" placeholder="Confirm Password" value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} />
              {error && <FormError>{error}</FormError>}
              <p className={HINT}>
                By creating an account, you confirm you are at least 16 and
                accept our{" "}
                <a href="/#terms" target="_blank" rel="noopener noreferrer" className={HINT_LINK}>Terms of Service</a>
                {" "}and{" "}
                <a href="/#privacy" target="_blank" rel="noopener noreferrer" className={HINT_LINK}>Privacy Policy</a>.
              </p>
              <RpgButton type="submit" disabled={busy}>{busy ? 'Creating…' : 'Create Account'}</RpgButton>
              <RpgButton type="button" disabled={busy} onClick={() => handleGithubAuth('signup')}>Create account with GitHub</RpgButton>
              <ButtonRow>
                <RpgButton type="button" onClick={() => { setPassword(''); goTo('login') }}>Back to Login</RpgButton>
                <RpgButton type="button" onClick={() => setShowOptions(true)}>Options</RpgButton>
              </ButtonRow>
            </form>
          ) : (
            <form className="contents" onSubmit={handleLogin}>
              <RpgInput type="text" name="email" autoComplete="email" placeholder="Email" value={loginIdentifier} onChange={e => setLoginIdentifier(e.target.value)} />
              <RpgInput type="password" name="password" autoComplete="current-password" placeholder="Password" value={password} onChange={e => setPassword(e.target.value)} />
              <button
                type="button"
                className="-mt-1 cursor-pointer self-end border-none bg-transparent p-0 font-pixel text-[clamp(6px,1cqmin,8px)] tracking-[1px] text-gold-text/50 uppercase transition-[color,text-shadow] hover:text-gold-bright hover:text-shadow-glow-gold focus-visible:text-gold-bright focus-visible:outline-1 focus-visible:outline-offset-3 focus-visible:outline-gold focus-visible:outline-dashed"
                onClick={() => { setEmail(loginIdentifier); setPassword(''); setCode(''); goTo('forgot') }}>
                Forgot password?
              </button>
              {notice && <p className={NOTICE}>{notice}</p>}
              {error && <FormError>{error}</FormError>}
              <RpgButton type="submit" disabled={busy}>{busy ? 'Logging in…' : 'Login'}</RpgButton>
              <RpgButton type="button" disabled={busy} onClick={() => handleGithubAuth('login')}>Login with GitHub</RpgButton>
              <ButtonRow>
                <RpgButton type="button" onClick={() => { setPassword(''); goTo('register') }}>Create account</RpgButton>
                <RpgButton type="button" onClick={() => setShowOptions(true)}>Options</RpgButton>
              </ButtonRow>
            </form>
          )}
        </Panel>
      </div>

      {showOptions && (
        <OptionsModal onClose={() => setShowOptions(false)} audioRef={audioRef} />
      )}
    </div>
  )
}