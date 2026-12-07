import type { EventWithJoinStatus } from '@sola/sdk'

const SNAPSHOT_PREFIX = 'seastar:eventListSnapshot:'
const IN_APP_NAV_KEY = 'seastar:inAppEventNav'
const SNAPSHOT_TTL_MS = 15 * 60 * 1000

export interface EventListSnapshot {
    scrollY: number
    events: EventWithJoinStatus[]
    page: number
    hasMore: boolean
    ts: number
}

export type EventListSnapshotInput = Omit<EventListSnapshot, 'ts'> & {
    ts?: number
}

function getStorage(): Storage | null {
    if (typeof window === 'undefined') return null
    try {
        return window.sessionStorage
    } catch {
        return null
    }
}

export function saveEventListSnapshot(urlKey: string, snapshot: EventListSnapshotInput): void {
    const storage = getStorage()
    if (!storage) return
    try {
        const payload: EventListSnapshot = {
            scrollY: snapshot.scrollY,
            events: snapshot.events,
            page: snapshot.page,
            hasMore: snapshot.hasMore,
            ts: snapshot.ts ?? Date.now(),
        }
        storage.setItem(`${SNAPSHOT_PREFIX}${urlKey}`, JSON.stringify(payload))
    } catch {
        // Ignore quota / security errors in restricted browsing contexts.
    }
}

export function consumeEventListSnapshot(urlKey: string): EventListSnapshot | null {
    const storage = getStorage()
    if (!storage) return null
    const key = `${SNAPSHOT_PREFIX}${urlKey}`
    try {
        const raw = storage.getItem(key)
        if (!raw) return null
        storage.removeItem(key)

        const parsed = JSON.parse(raw) as Partial<EventListSnapshot>
        if (
            typeof parsed.ts !== 'number' ||
            Date.now() - parsed.ts > SNAPSHOT_TTL_MS ||
            typeof parsed.scrollY !== 'number' ||
            !Array.isArray(parsed.events) ||
            typeof parsed.page !== 'number' ||
            typeof parsed.hasMore !== 'boolean'
        ) {
            return null
        }

        return {
            scrollY: parsed.scrollY,
            events: parsed.events,
            page: parsed.page,
            hasMore: parsed.hasMore,
            ts: parsed.ts,
        }
    } catch {
        try {
            storage.removeItem(key)
        } catch {
            // Ignore storage errors.
        }
        return null
    }
}

export function markInAppEventNavigation(): void {
    const storage = getStorage()
    if (!storage) return
    try {
        storage.setItem(IN_APP_NAV_KEY, String(Date.now()))
    } catch {
        // Ignore quota / security errors.
    }
}

export function hasInAppEventNavigation(): boolean {
    if (typeof window === 'undefined') return false
    if (window.history.length <= 1) return false

    const storage = getStorage()
    if (storage) {
        try {
            const raw = storage.getItem(IN_APP_NAV_KEY)
            if (raw) {
                const ts = Number(raw)
                if (Number.isFinite(ts) && Date.now() - ts <= SNAPSHOT_TTL_MS) {
                    return true
                }
            }
        } catch {
            // Ignore storage errors and fall through to referrer check.
        }
    }

    if (typeof document !== 'undefined' && document.referrer) {
        try {
            return new URL(document.referrer).origin === window.location.origin
        } catch {
            return false
        }
    }

    return false
}
