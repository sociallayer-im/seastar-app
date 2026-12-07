'use client'

import {
    Carousel,
    CarouselContent,
    CarouselItem,
    type CarouselApi,
} from "@/components/ui/carousel"
import Autoplay from 'embla-carousel-autoplay'
import { PopupCity } from "@sola/sdk"
import { useEffect, useState } from "react"
import { ArrowRight, ChevronLeft, ChevronRight } from "lucide-react"
import { cfImage } from "@/utils"
import Img from "@/components/Img"
import type { Dictionary } from "@/lang"


export default function Features(props: { featuredPopupCities: PopupCity[], lang: Dictionary }) {
    const [api, setApi] = useState<CarouselApi>()
    const [activeIndex, setActiveIndex] = useState(0)

    const count = props.featuredPopupCities.length

    useEffect(() => {
        if (!api) return
        const handleSelect = () => setActiveIndex(api.selectedScrollSnap())
        handleSelect()
        api.on('select', handleSelect)
        api.on('reInit', handleSelect)
        return () => {
            api.off('select', handleSelect)
            api.off('reInit', handleSelect)
        }
    }, [api])

    // With nothing featured this rendered an empty bordered, shadowed box —
    // same defect as the pop-up city section below it, and just as visible.
    if (!count) return null

    return (
        <div className="relative w-full mb-5 overflow-hidden rounded-lg border border-gray-200 shadow-sm">
            <Carousel
                setApi={setApi}
                opts={{ loop: count > 1 }}
                plugins={count > 1 ? [Autoplay({ delay: 5000 })] : []}
            >
                <CarouselContent>
                    {props.featuredPopupCities.map((popupCity, index) => (
                        <CarouselItem key={popupCity.id}>
                            <FeatureItem
                                popupCity={popupCity}
                                priority={index === 0}
                                ctaLabel={props.lang['View events']}
                            />
                        </CarouselItem>
                    ))}
                </CarouselContent>
            </Carousel>

            {count > 1 && (
                <>
                    <button
                        type="button"
                        aria-label="Previous featured pop-up city"
                        onClick={() => api?.scrollPrev()}
                        className="absolute left-3 top-1/2 -translate-y-1/2 z-10 w-8 h-8 rounded-full bg-black/50 hover:bg-black/75 text-white backdrop-blur-xs flex items-center justify-center transition-colors cursor-pointer"
                    >
                        <ChevronLeft className="w-4 h-4" />
                    </button>
                    <button
                        type="button"
                        aria-label="Next featured pop-up city"
                        onClick={() => api?.scrollNext()}
                        className="absolute right-3 top-1/2 -translate-y-1/2 z-10 w-8 h-8 rounded-full bg-black/50 hover:bg-black/75 text-white backdrop-blur-xs flex items-center justify-center transition-colors cursor-pointer"
                    >
                        <ChevronRight className="w-4 h-4" />
                    </button>

                    <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-10 flex items-center gap-1.5 rounded-full bg-black/40 backdrop-blur-xs px-2.5 py-1">
                        {props.featuredPopupCities.map((city, idx) => (
                            <button
                                key={city.id}
                                type="button"
                                aria-label={`Go to ${city.title}`}
                                onClick={() => api?.scrollTo(idx)}
                                className={`h-1.5 rounded-full transition-all cursor-pointer ${
                                    idx === activeIndex ? 'w-5 bg-white' : 'w-1.5 bg-white/50 hover:bg-white/80'
                                }`}
                            />
                        ))}
                    </div>
                </>
            )}
        </div>
    )
}

function FeatureItem(props: { popupCity: PopupCity, priority?: boolean, ctaLabel: string }) {
    // 固定 300px 高度。CarouselContent 是 flex 容器，slide 会被拉伸到最高的一张
    // 图片的高度，所以任由 img 用 h-auto 时，整个 carousel 的高度由最高的那张
    // 图片决定（一张竖图就能把首页顶开）。高度约束回到 slide 自身，图片用
    // object-cover 填充——这也是 a0cfb65 之前的做法。
    return (
        <a
            className="group relative block h-[220px] sm:h-[300px] overflow-hidden"
            href={`/event/${props.popupCity.group.name}`}
            aria-label={`${props.popupCity.title} — ${props.ctaLabel}`}
        >
            {props.popupCity.image_url && (
                // Only the first slide is visible on arrival, and it is the page's
                // LCP element — it loads eagerly at high priority. The other 20 are
                // 900px images nobody has scrolled to yet, so they wait.
                <Img
                    src={cfImage(props.popupCity.image_url, { width: 900, fit: 'scale-down' })}
                    alt={props.popupCity.title}
                    priority={props.priority}
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.015]"
                />
            )}

            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/45 via-black/15 to-transparent" />

            <span className="absolute bottom-3 right-3 sm:bottom-4 sm:right-4 inline-flex items-center gap-1.5 rounded-full bg-white/95 text-gray-900 group-hover:bg-white px-3.5 py-1.5 sm:px-4 sm:py-2 text-xs sm:text-sm font-semibold shadow-md transition-all">
                <span>{props.ctaLabel}</span>
                <ArrowRight className="w-3.5 h-3.5 sm:w-4 sm:h-4 transition-transform duration-200 group-hover:translate-x-0.5" />
            </span>
        </a>
    )
}


