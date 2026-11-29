/**
 * Text statistics for Persian (and English) text. Shared code: every function can import it with
 * `../_shared/text-stats.ts`, and «Git و Deploy» puts it in each function's bundle.
 */

export interface TextStats {
  /** Words: runs of letters or digits, Persian or Latin; the zero-width non-joiner keeps a word whole. */
  words: number
  /** Characters without spaces. */
  characters: number
  /** Sentences, split on . ! ? ؟ and line breaks. */
  sentences: number
  /** Paragraphs separated by an empty line. */
  paragraphs: number
  /** Whole minutes at about 200 words a minute; at least 1 for any text. */
  readingMinutes: number
  /** The most frequent words (stop words left out), at most five. */
  topWords: { word: string; count: number }[]
}

/** The most common Persian and English words, which say nothing about a note's subject. */
const STOP_WORDS = new Set([
  'و', 'در', 'به', 'از', 'که', 'این', 'را', 'با', 'است', 'برای', 'آن', 'یک', 'تا', 'هم', 'می', 'شد', 'شود',
  'بود', 'کرد', 'کند', 'ها', 'های', 'هر', 'اما', 'یا', 'نیز', 'باید', 'خود', 'ما', 'من', 'تو', 'او', 'شما',
  'آنها', 'بر', 'اگر', 'چه', 'دارد', 'هست', 'نیست', 'کنم', 'کنید', 'the', 'a', 'an', 'and', 'or', 'of', 'to',
  'in', 'on', 'for', 'is', 'are', 'was', 'it', 'this', 'that', 'with', 'as', 'at', 'be', 'by'
])

const WORD = /[\p{L}\p{N}‌]+/gu

/** Persian and Arabic digits to Latin ones, Arabic ي and ك to Persian ی and ک, so counts match. */
function normalize(text: string): string {
  return text
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/ي/g, 'ی')
    .replace(/ك/g, 'ک')
}

export function textStats(input: string): TextStats {
  const text = normalize(input).trim()
  if (!text) {
    return { words: 0, characters: 0, sentences: 0, paragraphs: 0, readingMinutes: 0, topWords: [] }
  }
  const words = (text.match(WORD) ?? []).map((w) => w.replace(/^‌+|‌+$/g, '')).filter(Boolean)
  const counts = new Map<string, number>()
  for (const raw of words) {
    const word = raw.toLowerCase()
    if (word.length < 2 || STOP_WORDS.has(word) || /^\d+$/.test(word)) {
      continue
    }
    counts.set(word, (counts.get(word) ?? 0) + 1)
  }
  const topWords = [...counts.entries()]
    .filter(([, count]) => count > 1)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'fa'))
    .slice(0, 5)
    .map(([word, count]) => ({ word, count }))

  return {
    words: words.length,
    characters: text.replace(/\s/g, '').length,
    sentences: text.split(/[.!?؟\n]+/).filter((s) => s.trim()).length,
    paragraphs: text.split(/\n\s*\n/).filter((p) => p.trim()).length,
    readingMinutes: Math.max(1, Math.round(words.length / 200)),
    topWords
  }
}
