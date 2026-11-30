import { numberForWhatsApp, type Guardian } from './storage'

export interface Member extends Guardian {
  id: string
  createdAt: number
}
type DirectoryIssue = 'invalid' | 'duplicateNumber' | 'memberChanged'
export class DirectoryError extends Error {
  constructor(public issue: DirectoryIssue) {
    super(issue)
  }
}
export function sameMember(a: Member, b: Member): boolean {
  return a.id === b.id && a.name === b.name && a.number === b.number && a.relation === b.relation
}
let connection: Promise<IDBDatabase> | undefined
function openDirectory(): Promise<IDBDatabase> {
  if (connection) return connection
  connection = new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open('ruko.family', 1)
    let legacy: string | null = null
    let migrated = false
    request.onupgradeneeded = () => {
      const members = request.result.createObjectStore('members', { keyPath: 'id' })
      members.createIndex('phone', 'number', { unique: true })
      try {
        legacy = localStorage.getItem('ruko.contact.v1')
        if (!legacy) return
        let old
        try {
          old = JSON.parse(legacy)
        } catch {
          return
        }
        if (
          typeof old?.name === 'string' &&
          typeof old?.number === 'string' &&
          typeof old?.relation === 'string'
        ) {
          const phone = numberForWhatsApp(old.number)
          if (phone && old.name.trim() && old.relation.trim()) {
            members.add({
              id: 'legacy',
              createdAt: 0,
              name: old.name.trim(),
              number: '+' + phone,
              relation: old.relation.trim(),
            })
            migrated = true
          }
        }
      } catch {
        request.transaction?.abort()
      }
    }
    request.onsuccess = () => {
      const db = request.result
      db.onversionchange = () => {
        db.close()
        connection = undefined
      }
      // The old record is retired only after the upgrade transaction commits.
      try {
        if (migrated && localStorage.getItem('ruko.contact.v1') === legacy)
          localStorage.removeItem('ruko.contact.v1')
      } catch {
        /* Collection is already committed. */
      }
      resolve(db)
    }
    request.onerror = () => reject(request.error)
  }).catch((error) => {
    connection = undefined
    throw error
  })
  return connection
}

// IndexedDB serialises read/write transactions across tabs. Validation and the write
// see one snapshot, including when two people try to register the same number.
async function directoryTransaction<T>(
  mode: IDBTransactionMode,
  operation: (store: IDBObjectStore, entries: Member[]) => T,
): Promise<T> {
  const db = await openDirectory()
  return new Promise((resolve, reject) => {
    const tx = db.transaction('members', mode),
      store = tx.objectStore('members')
    const request = store.getAll()
    let result: T, failure: unknown
    request.onsuccess = () => {
      try {
        const entries = (request.result as Member[]).sort(
          (a, b) => a.createdAt - b.createdAt || a.id.localeCompare(b.id),
        )
        result = operation(store, entries)
      } catch (error) {
        failure = error
        tx.abort()
      }
    }
    tx.oncomplete = () => resolve(result)
    tx.onabort = () => reject(failure ?? tx.error)
  })
}
export const readMembers = () => directoryTransaction('readonly', (_, entries) => entries)

export async function saveMember(input: Guardian, original: Member | null): Promise<void> {
  const phone = numberForWhatsApp(input.number),
    name = input.name.trim(),
    relation = input.relation.trim()
  if (!phone || !name || !relation) throw new DirectoryError('invalid')
  await directoryTransaction('readwrite', (store, entries) => {
    if (original && !entries.some((m) => sameMember(m, original)))
      throw new DirectoryError('memberChanged')
    if (entries.some((m) => m.number === '+' + phone && m.id !== original?.id))
      throw new DirectoryError('duplicateNumber')
    store.put({
      id: original?.id ?? crypto.randomUUID(),
      createdAt: original?.createdAt ?? Date.now(),
      name,
      relation,
      number: '+' + phone,
    })
  })
  notifyDirectory()
}

export async function removeMember(original: Member): Promise<void> {
  await directoryTransaction('readwrite', (store, entries) => {
    if (!entries.some((m) => sameMember(m, original))) throw new DirectoryError('memberChanged')
    store.delete(original.id)
  })
  notifyDirectory()
}
function notifyDirectory() {
  if (typeof BroadcastChannel !== 'undefined') {
    const channel = new BroadcastChannel('ruko.family.changes')
    channel.postMessage('refresh')
    channel.close()
  }
}
