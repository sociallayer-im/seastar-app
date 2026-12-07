'use client'

import {
    type CarouselApi,
    Carousel,
    CarouselContent,
    CarouselItem,
} from "@/components/ui/carousel"
import Autoplay from 'embla-carousel-autoplay'
import { PopupCity } from "@sola/sdk"
import { useEffect, useState } from "react"
import { cfImage } from "@/utils"
import Img from "@/components/Img"
import { Dictionary } from "@/lang"

/**
 * The homepage hero: featured pop-up cities, one slide each, every slide a
 * link to that city's events.
 *
 * The banner artwork carries the city's own title, so nothing is laid over it
 * but a "View events" button — without one, people did not realise the image
 * was the way in. With several slides there are arrows and dots; a single
 * slide neither loops nor autoplays.
 */
export default function Features(props: { featuredPopupCities: PopupCity[], lang: Dictionary }) {
    const [api, setApi] = useState<CarouselApi>()
    const [active, setActive] = useState(0)
    const count = props.featuredPopupCities.length

    useEffect(() => {
        if (!api) return
        const onSelect = () => setActive(api.selectedScrollSnap())
        onSelect()
        api.on('select', onSelect)
        api.on('reInit', onSelect)
        return () => {
            api.off('select', onSelect)
            api.off('reInit', onSelect)
        }
    }, [api])

    // With nothing featured this rendered an empty bordered, shadowed box —
    // same defect as the pop-up city section below it, and just as visible.
    if (!count) return null

    return <div className="relative w-full mb-5 overflow-hidden rounded-lg border-gray-200 shadow-sm">
        <Carousel setApi={setApi}
                  opts={{ loop: count > 1 }}
                  plugins={count > 1 ? [Autoplay({ delay: 5000 })] : []}>
            <CarouselContent>
                {props.featuredPopupCities.map((popupCity, index) => <CarouselItem key={popupCity.id}>
                    <FeatureItem popupCity={popupCity} priority={index === 0} cta={props.lang['View events']} />
                </CarouselItem>)}
            </CarouselContent>
        </Carousel>

        {count > 1 && <>
            <button type="button" aria-label="Previous"
                    onClick={() => api?.scrollPrev()}
                    className="absolute left-3 top-1/2 -translate-y-1/2 z-10 w-8 h-8 rounded-full bg-black/40 hover:bg-black/70 text-white flex items-center justify-center cursor-pointer">
                <i className="uil-angle-left text-xl" />
            </button>
            <button type="button" aria-label="Next"
                    onClick={() => api?.scrollNext()}
                    className="absolute right-3 top-1/2 -translate-y-1/2 z-10 w-8 h-8 rounded-full bg-black/40 hover:bg-black/70 text-white flex items-center justify-center cursor-pointer">
                <i className="uil-angle-right text-xl" />
            </button>
            <div className="absolute bottom-3 left-4 z-10 flex items-center gap-1.5">
                {props.featuredPopupCities.map((city, index) => <button
                    key={city.id} type="button" aria-label={city.title || undefined}
                    onClick={() => api?.scrollTo(index)}
                    className={`h-1.5 rounded-full transition-all cursor-pointer ${index === active ? 'w-5 bg-white' : 'w-1.5 bg-white/60'}`} />)}
            </div>
        </>}
    </div>
}

function FeatureItem(props: { popupCity: PopupCity, priority?: boolean, cta: string }) {
    // 固定 300px 高度。CarouselContent 是 flex 容器，slide 会被拉伸到最高的一张
    // 图片的高度，所以任由 img 用 h-auto 时，整个 carousel 的高度由最高的那张
    // 图片决定（一张竖图就能把首页顶开）。高度约束回到 slide 自身，图片用
    // object-cover 填充——这也是 a0cfb65 之前的做法。
    return <a className='group relative block h-[300px]' href={`/event/${props.popupCity.group.name}`}>
        {props.popupCity.image_url &&
            // Only the first slide is visible on arrival, and it is the page's
            // LCP element — it loads eagerly at high priority. The other 20 are
            // 900px images nobody has scrolled to yet, so they wait.
            <Img src={cfImage(props.popupCity.image_url, { width: 900, fit: 'scale-down' })}
                alt={props.popupCity.title}
                priority={props.priority}
                className='w-full h-full object-cover' />
        }
        {/* A low scrim so the button reads on any artwork. */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/35 to-transparent" />
        <span className="absolute right-4 bottom-3 z-1 inline-flex items-center gap-1 rounded-full bg-white px-4 py-1.5 text-sm font-semibold text-gray-900 shadow-md transition-transform group-hover:translate-x-0.5">
            {props.cta}
            <i className="uil-arrow-right text-lg" />
        </span>
    </a>
}
