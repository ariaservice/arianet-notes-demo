import { MAX_IMAGE_BYTES } from '../config'
import type { RealtimeStatus, User } from '../lib/arianet'
import {
  analyzeNote,
  baas,
  createNote,
  deleteNote,
  imageUrls,
  listNotes,
  removeImage,
  updateNote,
  uploadImage,
  type Note,
  type NoteStats
} from '../notes'
import { h, icon, toast } from './dom'
import { errorMessage, faDate, faNumber, faRelative } from './format'

const ACCEPT = 'image/png,image/jpeg,image/webp,image/gif'

/**
 * The signed-in screen: write a note (with an optional image), and the list of the user's notes,
 * kept current by Realtime. Answers the element and a cleanup function (closes the subscription).
 */
export function notesView(user: User): { element: HTMLElement; dispose: () => void } {
  const notes = new Map<number, Note>()
  const urls = new Map<string, string>()
  const stats = new Map<number, NoteStats>()
  // Ids already on screen: only new cards play the entrance animation.
  const seen = new Set<number>()
  let query = ''
  let loaded = false

  const count = h('span', { class: 'count fa-num', 'aria-live': 'polite' })
  const live = h('span', { class: 'live', 'data-status': 'connecting' }, h('span', { class: 'live-dot', 'aria-hidden': 'true' }), h('span', { class: 'live-text' }, 'در حال اتصال'))
  const list = h('ul', { class: 'note-grid', role: 'list', 'aria-busy': 'true' })
  const search = h('input', { type: 'search', id: 'search', class: 'search', placeholder: 'جستجو در یادداشت‌ها', 'aria-label': 'جستجو در یادداشت‌ها' })
  search.addEventListener('input', () => {
    query = search.value.trim().toLowerCase()
    renderList()
  })

  // Composer
  const title = h('input', { id: 'new-title', type: 'text', required: true, maxlength: 200, placeholder: 'عنوان یادداشت', autocomplete: 'off' })
  const body = h('textarea', { id: 'new-body', rows: 4, maxlength: 20000, placeholder: 'متن یادداشت…' })
  const picker = imagePicker('new-image')
  const save = h('button', { type: 'submit', class: 'btn btn-primary' }, icon('plus'), 'ذخیرهٔ یادداشت')
  const composer = h(
    'form',
    { class: 'card composer', 'aria-labelledby': 'composer-title' },
    h('h2', { id: 'composer-title', class: 'card-title' }, 'یادداشت تازه'),
    h('label', { for: 'new-title', class: 'sr-only' }, 'عنوان'),
    title,
    h('label', { for: 'new-body', class: 'sr-only' }, 'متن'),
    body,
    h('div', { class: 'composer-foot' }, picker.element, save)
  )
  composer.addEventListener('submit', async (event) => {
    event.preventDefault()
    if (!title.value.trim()) {
      toast('عنوان یادداشت را بنویسید.', 'error')
      title.focus()
      return
    }
    save.disabled = true
    let imagePath: string | null = null
    try {
      const file = picker.file()
      if (file) {
        imagePath = await uploadImage(user.id, file)
      }
      const note = await createNote({ title: title.value.trim(), body: body.value, image_path: imagePath })
      upsert(note)
      composer.reset()
      picker.clear()
      title.focus()
      toast('یادداشت ذخیره شد.')
    } catch (err) {
      if (imagePath) {
        await removeImage(imagePath)
      }
      toast(errorMessage(err), 'error')
    } finally {
      save.disabled = false
    }
  })

  const element = h(
    'div',
    { class: 'notes-page' },
    h(
      'div',
      { class: 'page-head' },
      h('div', {}, h('h1', { class: 'page-title' }, 'یادداشت‌های من ', count), h('p', { class: 'muted' }, 'فقط شما این یادداشت‌ها را می‌بینید؛ Policyهای RLS این را تضمین می‌کنند.')),
      live
    ),
    composer,
    h('div', { class: 'list-head' }, h('h2', { class: 'section-title' }, 'همهٔ یادداشت‌ها'), search),
    list
  )

  function upsert(note: Note): void {
    notes.set(note.id, note)
    void ensureUrls([note]).then(renderList)
  }

  async function ensureUrls(items: Note[]): Promise<void> {
    const missing = items.map((n) => n.image_path).filter((p): p is string => Boolean(p) && !urls.has(p as string))
    if (!missing.length) {
      return
    }
    const signed = await imageUrls(missing).catch(() => new Map<string, string>())
    for (const [path, url] of signed) {
      urls.set(path, url)
    }
  }

  async function load(): Promise<void> {
    try {
      const rows = await listNotes()
      notes.clear()
      for (const row of rows) {
        notes.set(row.id, row)
      }
      await ensureUrls(rows)
    } catch (err) {
      toast(errorMessage(err), 'error')
    }
    loaded = true
    renderList()
  }

  function renderList(): void {
    const all = [...notes.values()].sort((a, b) => b.created_at.localeCompare(a.created_at))
    const shown = query ? all.filter((n) => `${n.title}\n${n.body}`.toLowerCase().includes(query)) : all
    count.textContent = loaded ? `(${faNumber(all.length)})` : ''
    list.setAttribute('aria-busy', String(!loaded))
    if (!loaded) {
      list.replaceChildren(...[1, 2, 3].map(() => h('li', { class: 'note skeleton', 'aria-hidden': 'true' })))
      return
    }
    if (!shown.length) {
      list.replaceChildren(
        h(
          'li',
          { class: 'empty' },
          icon('note', 'icon icon-lg'),
          h('strong', {}, query ? 'یادداشتی با این عبارت پیدا نشد.' : 'هنوز یادداشتی ندارید.'),
          h('span', { class: 'muted' }, query ? 'عبارت دیگری را جستجو کنید.' : 'اولین یادداشت را بالا بنویسید؛ در تب دیگری هم بازش کنید تا Realtime را ببینید.')
        )
      )
      return
    }
    // Rebuilding the list would drop keyboard focus: put it back on the same button.
    const focusKey = (document.activeElement as HTMLElement | null)?.dataset?.focusKey
    list.replaceChildren(...shown.map(noteCard))
    for (const note of shown) {
      seen.add(note.id)
    }
    if (focusKey) {
      list.querySelector<HTMLElement>(`[data-focus-key="${focusKey}"]`)?.focus()
    }
  }

  function noteCard(note: Note): HTMLElement {
    const url = note.image_path ? urls.get(note.image_path) : undefined
    const s = stats.get(note.id)
    const analyze = h('button', { type: 'button', class: 'btn btn-small btn-ghost', 'data-focus-key': `analyze-${note.id}` }, icon('function'), 'تحلیل متن')
    analyze.addEventListener('click', async () => {
      analyze.disabled = true
      try {
        stats.set(note.id, await analyzeNote(note))
        renderList()
      } catch (err) {
        toast(errorMessage(err), 'error')
        analyze.disabled = false
      }
    })
    return h(
      'li',
      { class: seen.has(note.id) ? 'note' : 'note note-enter' },
      url ? h('img', { class: 'note-image', src: url, alt: `تصویر یادداشت «${note.title}»`, loading: 'lazy', decoding: 'async' }) : null,
      h(
        'div',
        { class: 'note-body' },
        h('h3', { class: 'note-title' }, note.title),
        note.body ? h('p', { class: 'note-text' }, note.body) : null,
        h('time', { class: 'note-time', datetime: note.updated_at, title: faDate(note.updated_at) }, note.updated_at !== note.created_at ? `ویرایش ${faRelative(note.updated_at)}` : faRelative(note.created_at)),
        s ? statsPanel(s) : null
      ),
      h(
        'div',
        { class: 'note-actions' },
        analyze,
        h('button', { type: 'button', class: 'btn btn-small btn-ghost', 'data-focus-key': `edit-${note.id}`, onclick: () => editDialog(note) }, icon('edit'), 'ویرایش'),
        h('button', { type: 'button', class: 'btn btn-small btn-danger-ghost', onclick: () => confirmDelete(note) }, icon('trash'), h('span', {}, 'حذف'), h('span', { class: 'sr-only' }, ` «${note.title}»`))
      )
    )
  }

  function editDialog(note: Note): void {
    const editTitle = h('input', { id: 'edit-title', type: 'text', required: true, maxlength: 200, value: note.title })
    const editBody = h('textarea', { id: 'edit-body', rows: 8, maxlength: 20000 })
    editBody.value = note.body
    const picker = imagePicker('edit-image', note.image_path ? urls.get(note.image_path) : undefined)
    const submit = h('button', { type: 'submit', class: 'btn btn-primary' }, 'ذخیرهٔ تغییرات')
    const dialog = h('dialog', { class: 'dialog', 'aria-labelledby': 'edit-heading' })
    const close = (): void => dialog.close()
    const form = h(
      'form',
      { class: 'form', method: 'dialog' },
      h('h2', { id: 'edit-heading', class: 'card-title' }, 'ویرایش یادداشت'),
      h('div', { class: 'field' }, h('label', { for: 'edit-title' }, 'عنوان'), editTitle),
      h('div', { class: 'field' }, h('label', { for: 'edit-body' }, 'متن'), editBody),
      picker.element,
      h('div', { class: 'dialog-actions' }, submit, h('button', { type: 'button', class: 'btn btn-ghost', onclick: close }, 'انصراف'))
    )
    form.addEventListener('submit', async (event) => {
      event.preventDefault()
      if (!editTitle.value.trim()) {
        editTitle.focus()
        return
      }
      submit.disabled = true
      let uploaded: string | null = null
      try {
        const patch: Partial<Note> = { title: editTitle.value.trim(), body: editBody.value }
        const file = picker.file()
        if (file) {
          uploaded = await uploadImage(user.id, file)
          patch.image_path = uploaded
        } else if (picker.removed()) {
          patch.image_path = null
        }
        const updated = await updateNote(note.id, patch)
        if (updated) {
          if (note.image_path && note.image_path !== updated.image_path) {
            await removeImage(note.image_path)
          }
          stats.delete(note.id)
          upsert(updated)
        }
        close()
        toast('تغییرات ذخیره شد.')
      } catch (err) {
        if (uploaded) {
          await removeImage(uploaded)
        }
        toast(errorMessage(err), 'error')
        submit.disabled = false
      }
    })
    dialog.append(form)
    dialog.addEventListener('close', () => dialog.remove())
    document.body.append(dialog)
    dialog.showModal()
  }

  function confirmDelete(note: Note): void {
    const dialog = h('dialog', { class: 'dialog dialog-small', 'aria-labelledby': 'delete-heading' })
    const yes = h('button', { type: 'button', class: 'btn btn-danger' }, 'حذف شود')
    const no = h('button', { type: 'button', class: 'btn btn-ghost', onclick: () => dialog.close() }, 'انصراف')
    yes.addEventListener('click', async () => {
      yes.disabled = true
      try {
        await deleteNote(note)
        notes.delete(note.id)
        renderList()
        toast('یادداشت حذف شد.')
        dialog.close()
      } catch (err) {
        toast(errorMessage(err), 'error')
        yes.disabled = false
      }
    })
    dialog.append(
      h('h2', { id: 'delete-heading', class: 'card-title' }, 'حذف یادداشت؟'),
      h('p', { class: 'muted' }, `«${note.title}» و تصویرش برای همیشه حذف می‌شوند.`),
      h('div', { class: 'dialog-actions' }, yes, no)
    )
    dialog.addEventListener('close', () => dialog.remove())
    document.body.append(dialog)
    dialog.showModal()
    no.focus()
  }

  // Realtime: changes made in another tab or device appear here. INSERT and UPDATE carry the row;
  // DELETE carries only its id (RLS hides the rest).
  const subscription = baas.subscribe<Note>({
    channel: `notes-${user.id}`,
    table: 'notes',
    onChange: (change) => {
      if (change.type === 'DELETE') {
        const id = Number(change.old_record?.id)
        if (notes.delete(id)) {
          renderList()
        }
        return
      }
      if (change.record) {
        upsert(change.record)
      }
    },
    onStatus: (status) => setLive(status),
    onReconnect: () => void load()
  })

  function setLive(status: RealtimeStatus): void {
    live.dataset.status = status
    const text = live.querySelector('.live-text')
    if (text) {
      text.textContent = status === 'live' ? 'به‌روزرسانی زنده' : status === 'connecting' ? 'در حال اتصال' : 'قطع؛ دوباره وصل می‌شود'
    }
  }

  renderList()
  void load()
  return { element, dispose: () => subscription.close() }
}

function statsPanel(s: NoteStats): HTMLElement {
  const item = (label: string, value: number): HTMLElement => h('div', { class: 'stat' }, h('dt', {}, label), h('dd', { class: 'fa-num' }, faNumber(value)))
  return h(
    'div',
    { class: 'stats', 'aria-live': 'polite' },
    h(
      'dl',
      { class: 'stat-row' },
      item('کلمه', s.words),
      item('نویسه', s.characters),
      item('جمله', s.sentences),
      item('دقیقه مطالعه', s.readingMinutes)
    ),
    s.topWords.length
      ? h('p', { class: 'top-words' }, 'پرتکرار: ', ...s.topWords.map((w) => h('span', { class: 'chip' }, w.word, ' ', h('span', { class: 'fa-num' }, `×${faNumber(w.count)}`))))
      : null,
    h('p', { class: 'stats-source' }, 'محاسبه‌شده با Function ', h('code', { dir: 'ltr' }, 'note-stats'))
  )
}

/** A file input for one image with a preview, size and type checks, and (when editing) removal. */
function imagePicker(id: string, currentUrl?: string): { element: HTMLElement; file: () => File | null; removed: () => boolean; clear: () => void } {
  let chosen: File | null = null
  let removed = false
  let objectUrl: string | null = null
  const input = h('input', { id, type: 'file', accept: ACCEPT, class: 'sr-only' })
  const preview = h('div', { class: 'picker-preview' })
  const label = h('label', { for: id, class: 'btn btn-ghost btn-small picker-label' }, icon('image'), 'افزودن تصویر')
  const remove = h('button', { type: 'button', class: 'link-btn', hidden: true }, 'برداشتن تصویر')

  function show(url: string | null): void {
    preview.replaceChildren(url ? h('img', { src: url, alt: 'پیش‌نمایش تصویر' }) : '')
    preview.hidden = !url
    remove.hidden = !url
    label.lastChild!.textContent = url ? 'تعویض تصویر' : 'افزودن تصویر'
  }
  input.addEventListener('change', () => {
    const file = input.files?.[0] ?? null
    if (!file) {
      return
    }
    if (!ACCEPT.split(',').includes(file.type)) {
      toast('فقط تصویر PNG، JPEG، WebP یا GIF.', 'error')
      input.value = ''
      return
    }
    if (file.size > MAX_IMAGE_BYTES) {
      toast('حجم تصویر حداکثر ۵ مگابایت است.', 'error')
      input.value = ''
      return
    }
    chosen = file
    removed = false
    if (objectUrl) {
      URL.revokeObjectURL(objectUrl)
    }
    objectUrl = URL.createObjectURL(file)
    show(objectUrl)
  })
  remove.addEventListener('click', () => {
    chosen = null
    removed = true
    input.value = ''
    show(null)
  })
  show(currentUrl ?? null)
  return {
    element: h('div', { class: 'picker' }, label, input, remove, preview),
    file: () => chosen,
    removed: () => removed,
    clear: () => {
      chosen = null
      removed = false
      input.value = ''
      show(null)
    }
  }
}
