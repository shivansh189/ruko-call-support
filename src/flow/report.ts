import { en } from '../i18n/en'
import { hi } from '../i18n/hi'

// Read only an explicit heading at the start of a line. Unlabelled words stay verbatim.
const fieldNames = new Map<string, number>()
for (const fields of [en.fields, hi.fields]) {
  fields.forEach((label, i) => fieldNames.set(label.normalize('NFC').toLowerCase(), i))
}

export function reviewNote(text: string, previous: string[], fields: string[]) {
  const details = fields.map((_, i) => previous[i] ?? '')
  const entries = fields.map(() => [] as { line: number; value: string }[])
  const lines = text.trim().split(/\r?\n/u)
  const consumed = new Set<number>()
  let conflict = false

  lines.forEach((line, index) => {
    const match = line.match(/^\s*([^:：\n]+)[:：]\s*(.*?)\s*$/u)
    if (!match) return
    const field = fieldNames.get(match[1].trim().normalize('NFC').toLowerCase())
    if (field === undefined) return
    // Multiple headings on a single line can be ambiguous. Keep that line intact.
    const value = match[2]
    const inline = value
      .normalize('NFC')
      .toLowerCase()
      .replace(/\s*[:：]/gu, ':')
    if (Array.from(fieldNames.keys()).some((label) => inline.includes(label + ':'))) return
    if (value) entries[field].push({ line: index, value })
    else consumed.add(index)
  })

  const previousConflicts: string[] = []
  entries.forEach((items, i) => {
    const values = new Set([details[i], ...items.map(({ value }) => value)].filter(Boolean))
    if (values.size > 1) {
      conflict = true
      if (details[i]) previousConflicts.push(fields[i] + ': ' + details[i])
      details[i] = ''
    } else {
      details[i] = [...values][0] ?? ''
      items.forEach(({ line }) => consumed.add(line))
    }
  })
  const note = [...previousConflicts, ...lines.filter((_, i) => !consumed.has(i))].join('\n').trim()
  return { details, note, conflict }
}
