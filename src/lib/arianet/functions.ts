import type { Auth } from './auth'
import { request } from './http'

/** Calls the project's Edge Functions at /functions/v1/<name> (https://docs.ariaservice.net/baas/functions). */
export class Functions {
  constructor(
    private readonly url: string,
    private readonly anonKey: string,
    private readonly auth: Auth
  ) {}

  /**
   * POSTs `body` as JSON and answers the decoded reply. Authorization is the signed-in user's
   * token, or the anon key (also a JWT of the project) when nobody is signed in.
   */
  async invoke<T>(name: string, body: unknown): Promise<T> {
    const token = (await this.auth.accessToken()) ?? this.anonKey
    return request<T>(`${this.url}/functions/v1/${encodeURIComponent(name)}`, {
      method: 'POST',
      headers: { apikey: this.anonKey, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    })
  }
}
