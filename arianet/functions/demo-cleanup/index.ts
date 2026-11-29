/**
 * demo-cleanup: deletes the public demo's old images and guest accounts. Called every minute by
 * the demo-files-cleanup Cron job (arianet/config.toml); the notes themselves are deleted by the
 * demo-notes-cleanup SQL job.
 *
 * - Images older than 10 minutes: deleted through the Storage API, so the files themselves are
 *   removed, not only their storage.objects rows.
 * - Guest (anonymous) users older than an hour: deleted through the Auth admin API; their notes
 *   go with them (on delete cascade).
 *
 * The function takes no input and only deletes what is already past its time, so calling it more
 * often changes nothing. It needs the service key: turn on «Service key in functions»
 * (`arianet baas functions config set <project> --expose-service-key`).
 */
const BUCKET = 'note-images'
const FILE_MAX_AGE = '10 minutes'
const GUEST_MAX_AGE = '1 hour'

const url = (Deno.env.get('ARIANET_BAAS_URL') ?? '').replace(/\/+$/, '')
const serviceKey = Deno.env.get('ARIANET_BAAS_SERVICE_ROLE_KEY') ?? ''

const headers = (): Record<string, string> => ({
  apikey: serviceKey,
  Authorization: `Bearer ${serviceKey}`,
  'Content-Type': 'application/json'
})

async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
  const response = await fetch(`${url}${path}`, {
    method,
    headers: headers(),
    body: body === undefined ? undefined : JSON.stringify(body)
  })
  const text = await response.text()
  if (!response.ok) {
    throw new Error(`${method} ${path.split('?')[0]}: ${response.status} ${text.slice(0, 300)}`)
  }
  return (text ? JSON.parse(text) : null) as T
}

async function deleteOldFiles(): Promise<number> {
  const rows = await call<{ name: string }[]>('POST', '/rest/v1/rpc/demo_expired_files', { max_age: FILE_MAX_AGE })
  const names = rows.map((r) => r.name)
  if (names.length === 0) {
    return 0
  }
  const deleted = await call<unknown[]>('DELETE', `/storage/v1/object/${BUCKET}`, { prefixes: names })
  return Array.isArray(deleted) ? deleted.length : names.length
}

async function deleteOldGuests(): Promise<number> {
  const rows = await call<{ id: string }[]>('POST', '/rest/v1/rpc/demo_expired_guests', { max_age: GUEST_MAX_AGE })
  let count = 0
  for (const { id } of rows) {
    await call('DELETE', `/auth/v1/admin/users/${encodeURIComponent(id)}`)
    count += 1
  }
  return count
}

Deno.serve(async () => {
  if (!url || !serviceKey) {
    return Response.json({ error: 'service_key_missing', message: 'Turn on the service key for functions.' }, { status: 503 })
  }
  try {
    const files = await deleteOldFiles()
    const guests = await deleteOldGuests()
    if (files || guests) {
      console.log(`demo-cleanup: ${files} files, ${guests} guests deleted`)
    }
    return Response.json({ files_deleted: files, guests_deleted: guests })
  } catch (err) {
    console.error(`demo-cleanup: ${err instanceof Error ? err.message : String(err)}`)
    return Response.json({ error: 'cleanup_failed' }, { status: 500 })
  }
})
