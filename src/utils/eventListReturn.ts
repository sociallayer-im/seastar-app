import type {EventWithJoinStatus} from '@sola/sdk'

/**
 * Coming back from an event to the group's event list at the spot you left.
 *
 * Clicking an event in the list saves what the list held (the pages loaded so
 * far) and how far down it was, keyed by the list's URL, and notes which event
 * was opened from it. The list restores that once on its next mount — by the
 * browser's back button, the detail page's Back button, or the group link
 * there — and the Back button only goes back in history for an event that was
 * actually opened from the list, so on a shared link it can't take you off
 * the site.
 *
 * sessionStorage: per tab, gone with it. Entries expire after half an hour,
 * after which the list just starts at the top as before.
 */
const LIST_PREFIX = 'sola:eventList:'
const OPENED_PREFIX = 'sola:eventOpenedFrom:'
const TTL_MS = 30 * 60 * 1000

export interface EventListSnapshot {
    events: EventWithJoinStatus[]
    page: number
    hasMore: boolean
    scrollY: number
}

const storage = (): Storage | null => {
    try {
        return typeof window === 'undefined' ? null : window.sessionStorage
    } catch {
        return null
    }
}

const listKey = () => LIST_PREFIX + window.location.pathname + window.location.search

export function rememberEventList(eventId: string, snapshot: EventListSnapshot) {
    const store = storage()
    if (!store) return
    try {
        const at = Date.now()
        store.setItem(listKey(), JSON.stringify({...snapshot, at}))
        store.setItem(OPENED_PREFIX + eventId, JSON.stringify({url: window.location.pathname + window.location.search, at}))
    } catch {
        // Full or blocked storage: the list simply starts at the top.
    }
}

const readFresh = <T>(store: Storage, key: string): T | null => {
    const raw = store.getItem(key)
    if (!raw) return null
    const value = JSON.parse(raw) as T & {at?: number}
    return typeof value.at === 'number' && Date.now() - value.at < TTL_MS ? value : null
}

/** The saved state for the list at the current URL, once — it is removed as it is read. */
export function takeEventList(): EventListSnapshot | null {
    const store = storage()
    if (!store) return null
    const key = listKey()
    try {
        const snapshot = readFresh<EventListSnapshot>(store, key)
        return snapshot && Array.isArray(snapshot.events) ? snapshot : null
    } catch {
        return null
    } finally {
        try { store.removeItem(key) } catch { /* ignore */ }
    }
}

/** Whether this event was opened from an event list in this tab (and recently). */
export function openedFromEventList(eventId: string): boolean {
    const store = storage()
    if (!store) return false
    try {
        return !!readFresh(store, OPENED_PREFIX + eventId)
    } catch {
        return false
    }
}
