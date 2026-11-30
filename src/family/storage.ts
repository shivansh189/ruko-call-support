export interface Guardian {
  name: string
  number: string
  relation: string
}
export interface Alert {
  id: string
  time: string
  text: string
}
const contactKey = 'ruko.contact.v1',
  alertKey = 'ruko.alerts.v1'
export function numberForWhatsApp(value: string): string | null {
  const trimmed = value.trim().replace(/[\s()-]/g, '')
  return /^\+91[6-9]\d{9}$/.test(trimmed) ? trimmed.slice(1) : null
}
export function readGuardian(store: Storage): Guardian | null {
  try {
    const g = JSON.parse(store.getItem(contactKey) ?? 'null')
    return g &&
      typeof g.name === 'string' &&
      typeof g.relation === 'string' &&
      typeof g.number === 'string' &&
      numberForWhatsApp(g.number)
      ? g
      : null
  } catch {
    return null
  }
}
export function saveGuardian(store: Storage, g: Guardian): void {
  if (!g.name.trim() || !g.relation.trim() || !numberForWhatsApp(g.number)) throw Error('invalid')
  store.setItem(
    contactKey,
    JSON.stringify({
      name: g.name.trim(),
      relation: g.relation.trim(),
      number: '+' + numberForWhatsApp(g.number),
    }),
  )
}
export function readAlerts(store: Storage): Alert[] {
  try {
    const data: unknown = JSON.parse(store.getItem(alertKey) ?? '[]')
    return Array.isArray(data)
      ? data.filter(
          (a) =>
            a &&
            typeof a.text === 'string' &&
            typeof a.time === 'string' &&
            typeof a.id === 'string',
        )
      : []
  } catch {
    return []
  }
}
export function logDraft(store: Storage, alert: Alert): void {
  const items = readAlerts(store)
  if (!items.some((a) => a.id === alert.id))
    store.setItem(alertKey, JSON.stringify([alert, ...items]))
}
export function whatsappLink(g: Guardian, text: string): string {
  const phone = numberForWhatsApp(g.number)
  if (!phone) throw Error('invalid')
  return 'https://wa.me/' + phone + '?text=' + encodeURIComponent(text)
}
