import {RefObject, useEffect} from 'react'

/** Let a vertical mouse wheel scroll the referenced bar sideways. The bar may mount later, so poll until it exists. */
export default function useWheelScrollX(ref: RefObject<HTMLDivElement | null>) {
    useEffect(() => {
        const handleScroll = (e: Event) => {
            ref.current!.scrollLeft = ref.current!.scrollLeft + (e as WheelEvent).deltaY
        }

        const a = setInterval(() => {
            if (!!ref.current) {
                ref.current?.addEventListener('wheel', handleScroll)
                clearInterval(a)
            }
        }, 100)

        return () => {
            clearInterval(a)
            ref.current?.removeEventListener('wheel', handleScroll)
        }
    }, [])
}
