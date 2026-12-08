import { del, get, set } from 'idb-keyval'
import type { StorageAdapter } from '../types'

/** IndexedDB (via idb-keyval) with a localStorage fallback for private modes that block IDB. */
export function createWebStorage(): StorageAdapter {
  let useIdb = typeof indexedDB !== 'undefined'
  return {
    async get<T>(key: string) {
      if (useIdb) {
        try {
          return (await get(key)) as T | undefined
        } catch {
          useIdb = false
        }
      }
      const raw = localStorage.getItem(key)
      return raw ? (JSON.parse(raw) as T) : undefined
    },
    async set<T>(key: string, value: T) {
      if (useIdb) {
        try {
          await set(key, value)
          return
        } catch {
          useIdb = false
        }
      }
      localStorage.setItem(key, JSON.stringify(value))
    },
    async del(key: string) {
      if (useIdb) {
        try {
          await del(key)
        } catch {
          /* ignore */
        }
      }
      localStorage.removeItem(key)
    },
  }
}
