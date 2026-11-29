/**
 * note-stats: POST {"title": "...", "body": "..."} -> statistics of the note's text.
 *
 * verify_jwt is on (arianet/config.toml), so the platform has already checked the token in
 * Authorization before this code runs: the claims in it can be trusted. The app calls it with the
 * signed-in user's token; the function answers 403 to the bare anon key, so only signed-in users
 * can use it. CORS is answered by the platform.
 *
 * Deployed by «Git و Deploy» from this directory; locally: `arianet baas functions serve note-stats`.
 */
import { textStats } from '../_shared/text-stats.ts'

const MAX_TEXT = 20_200

interface Claims {
  sub?: string
  role?: string
}

/** The payload of the (already verified) JWT in the Authorization header. */
function claimsOf(request: Request): Claims {
  const token = (request.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '')
  const payload = token.split('.')[1]
  if (!payload) {
    return {}
  }
  try {
    const json = atob(payload.replace(/-/g, '+').replace(/_/g, '/'))
    const bytes = Uint8Array.from(json, (c) => c.charCodeAt(0))
    return JSON.parse(new TextDecoder().decode(bytes)) as Claims
  } catch {
    return {}
  }
}

function error(status: number, code: string, message: string): Response {
  return Response.json({ error: code, message }, { status })
}

Deno.serve(async (request) => {
  if (request.method !== 'POST') {
    return error(405, 'method_not_allowed', 'Send a POST with {"title", "body"}.')
  }
  const claims = claimsOf(request)
  if (claims.role !== 'authenticated' || !claims.sub) {
    return error(403, 'sign_in_required', 'Sign in first: this function answers signed-in users only.')
  }

  const input = (await request.json().catch(() => null)) as { title?: unknown; body?: unknown } | null
  const title = typeof input?.title === 'string' ? input.title : ''
  const body = typeof input?.body === 'string' ? input.body : ''
  if (title.length + body.length > MAX_TEXT) {
    return error(413, 'text_too_long', `A note is at most ${MAX_TEXT} characters.`)
  }

  const stats = textStats(`${title}\n\n${body}`)
  console.log(`note-stats: ${stats.words} words for user ${claims.sub}`)
  return Response.json({ ...stats, analyzed_at: new Date().toISOString() })
})
