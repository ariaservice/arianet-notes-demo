import type { Auth } from './auth'
import { request } from './http'

/** Filters as the REST API writes them: `{ id: 'eq.42' }` is `?id=eq.42`. */
export type Filters = Record<string, string>

/**
 * The tables of the project over /rest/v1 (https://docs.ariaservice.net/baas/rest-api). Every call
 * carries the anon key and, when someone is signed in, their token: row level security decides
 * which rows each call may see or change.
 */
export class Rest {
  constructor(
    private readonly url: string,
    private readonly anonKey: string,
    private readonly auth: Auth
  ) {}

  /** GET /rest/v1/<table>?select=...&<filters>&order=... */
  select<T>(table: string, query: Filters = {}): Promise<T[]> {
    return this.call<T[]>('GET', table, query)
  }

  /** Inserts one row and answers it as stored (with its id and defaults). */
  async insert<T>(table: string, row: Partial<T>): Promise<T> {
    const rows = await this.call<T[]>('POST', table, {}, row, 'return=representation')
    return rows[0] as T
  }

  /** Updates the rows the filters match (and RLS allows) and answers them. */
  update<T>(table: string, filters: Filters, patch: Partial<T>): Promise<T[]> {
    return this.call<T[]>('PATCH', table, filters, patch, 'return=representation')
  }

  /** Deletes the rows the filters match (and RLS allows). */
  async delete(table: string, filters: Filters): Promise<void> {
    await this.call('DELETE', table, filters, undefined, 'return=minimal')
  }

  private async call<T>(method: string, table: string, query: Filters, body?: unknown, prefer?: string): Promise<T> {
    const token = await this.auth.accessToken()
    const headers: Record<string, string> = { apikey: this.anonKey }
    if (token) {
      headers.Authorization = `Bearer ${token}`
    }
    if (body !== undefined) {
      headers['Content-Type'] = 'application/json'
    }
    if (prefer) {
      headers.Prefer = prefer
    }
    const qs = new URLSearchParams(query).toString()
    return request<T>(`${this.url}/rest/v1/${encodeURIComponent(table)}${qs ? `?${qs}` : ''}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body)
    })
  }
}
