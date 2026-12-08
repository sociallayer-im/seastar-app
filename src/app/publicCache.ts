import {getServerSideAuth} from '@/app/actions'

/**
 * How long a server render for an anonymous visitor may reuse a public API
 * read (group, event, event lists, discover). Short on purpose: it absorbs
 * bursts of shared-link traffic, while an edit shows up for everyone within
 * half a minute. Signed-in visitors never get a cached read — the SDK sends
 * every request carrying a token with no-store — so hosts always see their
 * own edits immediately.
 *
 * The cache is per process (vinext's in-memory LRU), so each replica warms its
 * own.
 */
export const PUBLIC_DATA_REVALIDATE = 30

/** PUBLIC_DATA_REVALIDATE when the visitor is signed out, otherwise undefined
 *  (no caching). Use for reads made without the viewer's token too: a
 *  signed-in host must not be served a stale copy of their own group. */
export async function anonymousRevalidate(): Promise<number | undefined> {
    return (await getServerSideAuth()) ? undefined : PUBLIC_DATA_REVALIDATE
}
