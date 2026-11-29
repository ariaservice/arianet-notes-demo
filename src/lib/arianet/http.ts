/** An error answered by an Arianet BaaS API, with the HTTP status and the API's error code. */
export class BaasError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: string = ''
  ) {
    super(message)
    this.name = 'BaasError'
  }
}

/**
 * Reads the error of a failed response. The APIs answer in a few shapes:
 * Auth `{error_code, msg}`, REST `{code, message}`, Storage `{statusCode, error, message}`,
 * Functions whatever the function returns (here `{error, message}`).
 */
async function errorOf(response: Response): Promise<BaasError> {
  const body = (await response.json().catch(() => null)) as Record<string, unknown> | null
  const text = (k: string): string => (body && typeof body[k] === 'string' ? (body[k] as string) : '')
  const code = text('error_code') || text('code') || text('error')
  const message = text('msg') || text('message') || text('error_description') || response.statusText || 'Request failed'
  return new BaasError(message, response.status, code)
}

/** fetch that answers the decoded JSON body (or null for an empty one) and throws BaasError otherwise. */
export async function request<T>(url: string, init: RequestInit = {}): Promise<T> {
  let response: Response
  try {
    response = await fetch(url, init)
  } catch {
    throw new BaasError('network', 0, 'network_error')
  }
  if (!response.ok) {
    throw await errorOf(response)
  }
  if (response.status === 204) {
    return null as T
  }
  const text = await response.text()
  return (text ? JSON.parse(text) : null) as T
}
