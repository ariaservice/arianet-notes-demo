import { BAAS_ANON_KEY, BAAS_URL, IMAGE_BUCKET, STATS_FUNCTION } from './config'
import { BaasClient } from './lib/arianet'

/** One row of public.notes (arianet/migrations/0001_notes.sql). */
export interface Note {
  id: number
  user_id: string
  title: string
  body: string
  image_path: string | null
  created_at: string
  updated_at: string
}

/** What the note-stats function answers (arianet/functions/note-stats). */
export interface NoteStats {
  words: number
  characters: number
  sentences: number
  paragraphs: number
  readingMinutes: number
  topWords: { word: string; count: number }[]
}

export const baas = new BaasClient(BAAS_URL || 'http://localhost', BAAS_ANON_KEY)

const COLUMNS = 'id,user_id,title,body,image_path,created_at,updated_at'

/** The signed-in user's notes, newest first. RLS returns only their own rows. */
export function listNotes(): Promise<Note[]> {
  return baas.rest.select<Note>('notes', { select: COLUMNS, order: 'created_at.desc', limit: '200' })
}

/** user_id is filled by the database (default auth.uid()), never by the app. */
export function createNote(fields: Pick<Note, 'title' | 'body' | 'image_path'>): Promise<Note> {
  return baas.rest.insert<Note>('notes', fields)
}

export async function updateNote(id: number, patch: Partial<Pick<Note, 'title' | 'body' | 'image_path'>>): Promise<Note | null> {
  const rows = await baas.rest.update<Note>('notes', { id: `eq.${id}`, select: COLUMNS }, patch)
  return rows[0] ?? null
}

export async function deleteNote(note: Note): Promise<void> {
  await baas.rest.delete('notes', { id: `eq.${note.id}` })
  if (note.image_path) {
    await removeImage(note.image_path)
  }
}

const EXTENSIONS: Record<string, string> = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/gif': 'gif' }

/** Uploads into the user's own folder, <user id>/<random>.<ext>, the only place the policies allow. */
export async function uploadImage(userId: string, file: File): Promise<string> {
  const path = `${userId}/${crypto.randomUUID()}.${EXTENSIONS[file.type] ?? 'img'}`
  await baas.storage.upload(IMAGE_BUCKET, path, file)
  return path
}

export function removeImage(path: string): Promise<void> {
  return baas.storage.remove(IMAGE_BUCKET, path).catch(() => undefined)
}

/** Signed links (one hour) for the images of the notes on screen. */
export function imageUrls(paths: string[]): Promise<Map<string, string>> {
  return baas.storage.signedUrls(IMAGE_BUCKET, paths, 3600)
}

export function analyzeNote(note: Pick<Note, 'title' | 'body'>): Promise<NoteStats> {
  return baas.functions.invoke<NoteStats>(STATS_FUNCTION, { title: note.title, body: note.body })
}
