'use client'

import {useEffect, useRef, useState, ReactNode} from 'react'

export interface LazyMapMountProps {
    children: ReactNode
    className?: string
    style?: React.CSSProperties
}

// Defers mounting a Google Map (and the ~several-hundred-KB Maps JS bootstrap
// it pulls in) until the container scrolls near the viewport, mirroring the
// lazy-loading discipline @/components/Img already applies to images. Every
// map on the site used to mount eagerly as part of its page's initial tree,
// paying that cost even for visitors who never look at the map.
export default function LazyMapMount({children, className, style}: LazyMapMountProps) {
    const ref = useRef<HTMLDivElement>(null)
    const [shouldMount, setShouldMount] = useState(false)

    useEffect(() => {
        if (shouldMount) return
        const el = ref.current
        if (!el) return
        if (typeof IntersectionObserver === 'undefined') {
            setShouldMount(true)
            return
        }
        const observer = new IntersectionObserver(entries => {
            if (entries.some(entry => entry.isIntersecting)) {
                setShouldMount(true)
                observer.disconnect()
            }
        }, {rootMargin: '200px'})
        observer.observe(el)
        return () => observer.disconnect()
    }, [shouldMount])

    return <div ref={ref} className={className} style={style}>
        {shouldMount ? children : <div className="w-full h-full loading-bg"/>}
    </div>
}
