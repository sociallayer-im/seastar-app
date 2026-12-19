import {SolaSdkFunctionParams} from './types'
import {getSdkConfig, ClientMode} from './client'
import {request} from './request'
import {Profile} from './profile'
import {Group, Community} from './group'
import {BadgeClass} from './badge'
import {EventWithJoinStatus} from './event'

/** Multipart POST to an /upload endpoint — raw fetch, since request() only sends JSON. */
// Generous for a 10 MB file on a slow phone link, but finite: without it a
// stalled connection left the uploader on its spinner forever.
const UPLOAD_TIMEOUT_MS = 120_000

const postUpload = async (path: string, formData: FormData, authToken: string, clientMode?: ClientMode) => {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), UPLOAD_TIMEOUT_MS)
    let response: Response
    try {
        response = await fetch(`${getSdkConfig(clientMode).api}/api/v1${path}`, {
            method: 'POST',
            headers: {'Authorization': `Bearer ${authToken}`},
            body: formData,
            signal: controller.signal
        })
    } catch (e) {
        const zh = typeof document !== 'undefined' && document.documentElement.lang.startsWith('zh')
        if (controller.signal.aborted) {
            throw new Error(zh ? '上传超时，请检查网络后重试' : 'Upload timed out. Check your network and try again.')
        }
        throw new Error(zh ? '网络错误，上传失败，请重试' : 'Upload failed: network error. Try again.')
    } finally {
        clearTimeout(timer)
    }

    if (!response.ok) {
        const data = await response.json().catch(() => ({}))
        // A proxy's HTML error page has no JSON error; the status still helps.
        throw new Error(data.error || `Upload failed (HTTP ${response.status})`)
    }
    return await response.json()
}

/**
 * Upload an image to Cloudflare Images via the backend.
 */
export const uploadFile = async ({params, clientMode}: SolaSdkFunctionParams<{ file: Blob, authToken: string }>) => {
    const formData = new FormData()
    formData.append('file', params.file)
    const data = await postUpload('/upload/image', formData, params.authToken, clientMode)
    return data.url as string
}

/**
 * Upload a document (POST /upload/file) — a CV, a deck, whatever an
 * application form asked for.
 *
 * Separate from `uploadFile` above, which despite its name is the *image*
 * rail: that one is fed a re-encoded PNG blob, while this must send the
 * original File untouched, because the backend keys the stored object off the
 * real bytes and keeps the real extension. Sending a Blob here would upload a
 * document with no name at all.
 */
export const uploadDocument = async ({params, clientMode}: SolaSdkFunctionParams<{
    file: File,
    authToken: string
}>) => {
    const formData = new FormData()
    formData.append('file', params.file, params.file.name)

    return await postUpload('/upload/file', formData, params.authToken, clientMode) as {url: string, filename: string, size: number}
}

/**
 * Global search (public)
 */
export const search = async ({params, clientMode}: SolaSdkFunctionParams<{ keyword: string, authToken?: string }>) => {
    try {
        const data = await request<{
            // With authToken, each event carries the viewer's is_attending / is_starred / is_owner.
            events: EventWithJoinStatus[],
            groups: Group[],
            users: Profile[],
            badge_classes: BadgeClass[]
        }>('/search', {clientMode, params: {keyword: params.keyword}, authToken: params.authToken})

        return {
            events: data.events || [],
            groups: data.groups || [],
            profiles: data.users || [],
            badgeClasses: data.badge_classes || []
        }
    } catch {
        return {events: [], groups: [], profiles: [], badgeClasses: []}
    }
}

// ---- Search (soon design/SEARCH_PLAN.md) ----------------------------------

export type SearchType = 'event' | 'group' | 'user'
export type SearchTab = 'all' | SearchType

/** A search result event; a recurring series appears once, with its size. */
export type SearchEvent = EventWithJoinStatus & { recurring_count?: number }
export type SearchUser = Profile & { bio?: string | null }

export interface SearchCounts {
    /** Capped at 1000 by the API: show "1000+". */
    events: number
    groups: number
    users: number
}

export interface SearchAllResult {
    events: SearchEvent[]
    groups: Community[]
    users: SearchUser[]
    counts: SearchCounts
    /** Identifies this search in the anonymous search log; sent back with clicks. */
    searchId: string | null
}

export interface SearchPage<T> {
    items: T[]
    total: number
    nextPage: number | null
    /** Events only: how the total splits into not-yet-ended and ended. */
    upcoming?: number
    ended?: number
}

export interface SearchSuggestions {
    events: {id: string, title: string, start_time: string, end_time: string, timezone: string | null, image_url: string | null, recurring_count?: number}[]
    groups: Pick<Group, 'id' | 'name' | 'nickname' | 'image_url'>[]
    users: Pick<Profile, 'id' | 'name' | 'nickname' | 'image_url'>[]
}

export const SEARCH_COUNT_CAP = 1000

/**
 * The top few results of every type, their counts, and the search log id.
 * `tab` is the tab the page opened on, for the log. One call per new search.
 */
export const searchAll = async ({params, clientMode}: SolaSdkFunctionParams<{
    keyword: string, tab?: SearchTab, limit?: number, authToken?: string
}>): Promise<SearchAllResult> => {
    const data = await request<{
        events: SearchEvent[], groups: Community[], users: SearchUser[], counts: SearchCounts, search_id: string | null
    }>('/search', {
        clientMode,
        params: {keyword: params.keyword, type: 'all', tab: params.tab, limit: params.limit},
        authToken: params.authToken
    })
    return {events: data.events, groups: data.groups, users: data.users, counts: data.counts, searchId: data.search_id}
}

/** One page of one result type. */
export const searchByType = async <T extends SearchType>({params, clientMode}: SolaSdkFunctionParams<{
    keyword: string, type: T, page?: number, limit?: number, authToken?: string
}>): Promise<SearchPage<T extends 'event' ? SearchEvent : T extends 'group' ? Community : SearchUser>> => {
    const data = await request<Record<string, any> & {
        meta: {total: number, next_page: number | null, upcoming?: number, ended?: number}
    }>('/search', {
        clientMode,
        params: {keyword: params.keyword, type: params.type, page: params.page, limit: params.limit},
        authToken: params.authToken
    })
    return {
        items: data[`${params.type}s`] || [],
        total: data.meta.total,
        nextPage: data.meta.next_page,
        upcoming: data.meta.upcoming,
        ended: data.meta.ended
    }
}

/** Header typeahead: a few minimal rows of each type. Not logged. */
export const searchSuggest = async ({params, clientMode}: SolaSdkFunctionParams<{keyword: string}>): Promise<SearchSuggestions> => {
    return await request<SearchSuggestions>('/search/suggest', {clientMode, params: {keyword: params.keyword}})
}

/**
 * The account with exactly this email, as its public profile, or null.
 * Signed-in only and rate limited by the API (UsersController#by_email).
 */
export const getProfileByEmail = async ({params, clientMode}: SolaSdkFunctionParams<{email: string, authToken: string}>): Promise<Profile | null> => {
    return await request<Profile | null>('/users/by_email', {
        clientMode, params: {email: params.email}, authToken: params.authToken, noCache: true
    })
}

/** Which result a search led to. Fire and forget: it must never block navigation. */
export const reportSearchClick = ({params, clientMode}: SolaSdkFunctionParams<{
    searchId: string, type: SearchType, position: number
}>) => {
    request('/search/click', {
        clientMode,
        method: 'POST',
        body: {search_id: params.searchId, type: params.type, position: params.position}
    }).catch(() => {})
}
