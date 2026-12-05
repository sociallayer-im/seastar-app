import {DependencyList, useEffect, useState} from 'react'

type PageMeta = {page: number, total_pages: number, next_page: number | null}

/**
 * A "Load More" list over one of soon's paginated endpoints. Changing `deps`
 * refetches from whatever page is current, so callers reset to page 1 along
 * with the filter. A failed first page shows as empty; a failed later page
 * keeps what is already on screen.
 */
export default function usePagedList<T>(
    fetchPage: (page: number) => Promise<{data: T[], meta: PageMeta}>,
    deps: DependencyList,
    hasNext: (meta: PageMeta) => boolean = meta => meta.page < meta.total_pages
) {
    const [items, setItems] = useState<T[]>([])
    const [page, setPage] = useState(1)
    const [hasMore, setHasMore] = useState(false)
    const [loading, setLoading] = useState(true)

    useEffect(() => {
        let cancelled = false
        setLoading(true)
        fetchPage(page).then(res => {
            if (cancelled) return
            setItems(prev => page === 1 ? res.data : [...prev, ...res.data])
            setHasMore(hasNext(res.meta))
        }).catch(() => {
            if (!cancelled && page === 1) setItems([])
        }).finally(() => {
            if (!cancelled) setLoading(false)
        })
        return () => { cancelled = true }
    }, [...deps, page])

    return {items, page, setPage, hasMore, loading}
}
