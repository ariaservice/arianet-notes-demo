import { BaasError, request } from './http'

/** The signed-in user, as /auth/v1 returns it. */
export interface User {
  id: string
  email?: string
  phone?: string
  user_metadata?: Record<string, unknown>
}

/** A session: the access token (a JWT valid for one hour) and the refresh token that renews it. */
export interface Session {
  access_token: string
  refresh_token: string
  expires_at: number
  user: User
}

/** What POST /auth/v1/otp answers: where the code went and how long it is valid. */
export interface OtpSent {
  channel: 'sms' | 'email'
  expires_in: number
}

/** GET /auth/v1/settings: the sign-in methods this project has turned on. */
export interface AuthSettings {
  external: Record<string, boolean>
  disable_signup: boolean
}

type Listener = (session: Session | null) => void

interface TokenResponse {
  access_token: string
  refresh_token: string
  expires_in: number
  expires_at?: number
  user: User
}

const nowSeconds = (): number => Math.floor(Date.now() / 1000)

function toSession(t: TokenResponse): Session {
  return {
    access_token: t.access_token,
    refresh_token: t.refresh_token,
    expires_at: t.expires_at ?? nowSeconds() + t.expires_in,
    user: t.user
  }
}

/**
 * Auth over the documented HTTP API (https://docs.ariaservice.net/baas/auth-api): sign-up and
 * sign-in with email and password, one-time SMS codes, the email link's return, refresh and
 * sign-out. The session is kept in localStorage and shared between the tabs of the site.
 */
export class Auth {
  private session: Session | null = null
  private listeners = new Set<Listener>()
  private refreshing: Promise<Session | null> | null = null
  private readonly storageKey: string

  constructor(
    private readonly url: string,
    private readonly anonKey: string
  ) {
    this.storageKey = `arianet-baas:${new URL(url).host}:session`
    this.session = this.load()
    window.addEventListener('storage', (event) => {
      if (event.key === this.storageKey) {
        this.session = this.load()
        this.emit()
      }
    })
  }

  /** The current session, or null when nobody is signed in. */
  current(): Session | null {
    return this.session
  }

  /** Called with the new session (or null) after every sign-in, refresh and sign-out. */
  onChange(listener: Listener): () => void {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  settings(): Promise<AuthSettings> {
    return request<AuthSettings>(`${this.url}/auth/v1/settings`, { headers: this.headers() })
  }

  /**
   * Creates an account. With email confirmation on (the default) the answer has no session yet:
   * the user opens the link in the email, which returns to `redirectTo` signed in.
   */
  async signUp(email: string, password: string, redirectTo: string): Promise<Session | null> {
    const query = new URLSearchParams({ redirect_to: redirectTo })
    const answer = await request<Partial<TokenResponse>>(`${this.url}/auth/v1/signup?${query}`, {
      method: 'POST',
      headers: this.headers(),
      body: JSON.stringify({ email, password })
    })
    return answer.access_token ? this.store(toSession(answer as TokenResponse)) : null
  }

  async signInWithPassword(email: string, password: string): Promise<Session> {
    const answer = await request<TokenResponse>(`${this.url}/auth/v1/token?grant_type=password`, {
      method: 'POST',
      headers: this.headers(),
      body: JSON.stringify({ email, password })
    })
    return this.store(toSession(answer))
  }

  /** Sends a one-time code by SMS. Iranian numbers may be written 09… or +989…. */
  sendSmsCode(phone: string): Promise<OtpSent> {
    return request<OtpSent>(`${this.url}/auth/v1/otp`, {
      method: 'POST',
      headers: this.headers(),
      body: JSON.stringify({ phone, create_user: true })
    })
  }

  async verifySmsCode(phone: string, token: string): Promise<Session> {
    const answer = await request<TokenResponse>(`${this.url}/auth/v1/verify`, {
      method: 'POST',
      headers: this.headers(),
      body: JSON.stringify({ type: 'sms', phone, token })
    })
    return this.store(toSession(answer))
  }

  /**
   * Finishes the return from an email link: the session (or an error) arrives in the URL
   * fragment. Clears the fragment either way. Answers the error description, if any.
   */
  async handleRedirect(): Promise<string | null> {
    if (!location.hash.includes('access_token=') && !location.hash.includes('error=')) {
      return null
    }
    const params = new URLSearchParams(location.hash.slice(1))
    history.replaceState(null, '', location.pathname + location.search)
    const failure = params.get('error_description') ?? params.get('error')
    if (failure) {
      return failure
    }
    const accessToken = params.get('access_token') ?? ''
    const user = await request<User>(`${this.url}/auth/v1/user`, {
      headers: { ...this.headers(), Authorization: `Bearer ${accessToken}` }
    })
    this.store({
      access_token: accessToken,
      refresh_token: params.get('refresh_token') ?? '',
      expires_at: Number(params.get('expires_at')) || nowSeconds() + (Number(params.get('expires_in')) || 3600),
      user
    })
    return null
  }

  /** Signs out this session on the server (best effort) and forgets it here. */
  async signOut(): Promise<void> {
    const token = this.session?.access_token
    this.store(null)
    if (token) {
      await request(`${this.url}/auth/v1/logout?scope=local`, {
        method: 'POST',
        headers: { ...this.headers(), Authorization: `Bearer ${token}` }
      }).catch(() => undefined)
    }
  }

  /**
   * A valid access token for the signed-in user, renewed first when it ends within a minute;
   * null when nobody is signed in. Every API call goes through here.
   */
  async accessToken(): Promise<string | null> {
    const session = this.session
    if (!session) {
      return null
    }
    if (session.expires_at - 60 > nowSeconds()) {
      return session.access_token
    }
    const renewed = await this.refresh()
    return renewed?.access_token ?? null
  }

  /** Renews the session once, however many callers ask at the same time. */
  refresh(): Promise<Session | null> {
    this.refreshing ??= this.doRefresh().finally(() => {
      this.refreshing = null
    })
    return this.refreshing
  }

  private async doRefresh(): Promise<Session | null> {
    const refreshToken = this.session?.refresh_token
    if (!refreshToken) {
      return null
    }
    try {
      const answer = await request<TokenResponse>(`${this.url}/auth/v1/token?grant_type=refresh_token`, {
        method: 'POST',
        headers: this.headers(),
        body: JSON.stringify({ refresh_token: refreshToken })
      })
      return this.store(toSession(answer))
    } catch (err) {
      // Another tab may have renewed it a moment ago (the refresh token changes with every use).
      const latest = this.load()
      if (latest && latest.refresh_token !== refreshToken) {
        this.session = latest
        return latest
      }
      if (err instanceof BaasError && err.status >= 400 && err.status < 500) {
        this.store(null)
      }
      return null
    }
  }

  private headers(): Record<string, string> {
    return { apikey: this.anonKey, 'Content-Type': 'application/json' }
  }

  private store<T extends Session | null>(session: T): T {
    this.session = session
    try {
      if (session) {
        localStorage.setItem(this.storageKey, JSON.stringify(session))
      } else {
        localStorage.removeItem(this.storageKey)
      }
    } catch {
      // Private windows may refuse storage: the session then lasts as long as the page.
    }
    this.emit()
    return session
  }

  private load(): Session | null {
    try {
      const raw = localStorage.getItem(this.storageKey)
      const parsed = raw ? (JSON.parse(raw) as Session) : null
      return parsed?.access_token && parsed.user?.id ? parsed : null
    } catch {
      return null
    }
  }

  private emit(): void {
    for (const listener of this.listeners) {
      listener(this.session)
    }
  }
}
