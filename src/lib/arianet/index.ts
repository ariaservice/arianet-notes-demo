/**
 * A small, dependency-free client for the Arianet BaaS HTTP APIs, written for this sample so that
 * every request is visible and easy to follow. Each part maps to one documented API:
 *
 *   auth       /auth/v1        https://docs.ariaservice.net/baas/auth-api
 *   rest       /rest/v1        https://docs.ariaservice.net/baas/rest-api
 *   storage    /storage/v1     https://docs.ariaservice.net/baas/storage-api
 *   functions  /functions/v1   https://docs.ariaservice.net/baas/functions
 *   realtime   /realtime/v1    https://docs.ariaservice.net/baas/realtime
 *
 * The APIs also work with the common compatible client libraries; the panel's «API Keys و اتصال»
 * page shows a ready connection snippet.
 */
import { Auth } from './auth'
import { Functions } from './functions'
import { RealtimeSubscription, type RealtimeStatus, type RowChange } from './realtime'
import { Rest } from './rest'
import { Storage } from './storage'

export { BaasError } from './http'
export type { Session, User, OtpSent, AuthSettings } from './auth'
export type { RealtimeStatus, RowChange } from './realtime'

export class BaasClient {
  readonly auth: Auth
  readonly rest: Rest
  readonly storage: Storage
  readonly functions: Functions

  constructor(
    readonly url: string,
    private readonly anonKey: string
  ) {
    this.url = url.replace(/\/+$/, '')
    this.auth = new Auth(this.url, anonKey)
    this.rest = new Rest(this.url, anonKey, this.auth)
    this.storage = new Storage(this.url, anonKey, this.auth)
    this.functions = new Functions(this.url, anonKey, this.auth)
  }

  /** Subscribes to the INSERT, UPDATE and DELETE of one table. Call close() on the result to stop. */
  subscribe<T>(options: {
    channel: string
    table: string
    schema?: string
    onChange: (change: RowChange<T>) => void
    onStatus: (status: RealtimeStatus) => void
    onReconnect: () => void
  }): RealtimeSubscription<T> {
    return new RealtimeSubscription<T>(this.url, this.anonKey, this.auth, { schema: 'public', ...options })
  }
}
