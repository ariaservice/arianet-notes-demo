import type { Auth } from './auth'
import { request } from './http'

const encodePath = (path: string): string => path.split('/').map(encodeURIComponent).join('/')

/**
 * Files over /storage/v1 (https://docs.ariaservice.net/baas/storage-api). The policies on
 * storage.objects decide who may upload, read and delete each file.
 */
export class Storage {
  constructor(
    private readonly url: string,
    private readonly anonKey: string,
    private readonly auth: Auth
  ) {}

  /** Uploads a file to bucket/path. Answers the object's key ("bucket/path"). */
  async upload(bucket: string, path: string, file: Blob, options: { upsert?: boolean; cacheControl?: string } = {}): Promise<string> {
    const headers = await this.headers()
    headers['Content-Type'] = file.type || 'application/octet-stream'
    headers['cache-control'] = options.cacheControl ?? 'max-age=3600'
    if (options.upsert) {
      headers['x-upsert'] = 'true'
    }
    const answer = await request<{ Key: string }>(`${this.url}/storage/v1/object/${bucket}/${encodePath(path)}`, {
      method: 'POST',
      headers,
      body: file
    })
    return answer.Key
  }

  /** Short-lived links that open the files without a key, by path (a path the caller may not read is left out). */
  async signedUrls(bucket: string, paths: string[], expiresIn = 3600): Promise<Map<string, string>> {
    const out = new Map<string, string>()
    if (!paths.length) {
      return out
    }
    const headers = await this.headers()
    headers['Content-Type'] = 'application/json'
    const answer = await request<{ path: string; signedURL: string | null }[]>(`${this.url}/storage/v1/object/sign/${bucket}`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ expiresIn, paths })
    })
    for (const item of answer) {
      if (item.signedURL) {
        out.set(item.path, `${this.url}/storage/v1${item.signedURL}`)
      }
    }
    return out
  }

  async remove(bucket: string, path: string): Promise<void> {
    await request(`${this.url}/storage/v1/object/${bucket}/${encodePath(path)}`, {
      method: 'DELETE',
      headers: await this.headers()
    })
  }

  private async headers(): Promise<Record<string, string>> {
    const token = await this.auth.accessToken()
    return { apikey: this.anonKey, ...(token ? { Authorization: `Bearer ${token}` } : {}) }
  }
}
