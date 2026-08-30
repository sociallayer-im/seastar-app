'use client'

import GoogleMap from '@/components/client/Map'
import LazyMapMount from '@/components/client/LazyMapMount'
import {buttonVariants} from '@/components/shadcn/Button'
import {Dictionary} from '@/lang'

export interface MapMarkers {
    position: { lat: number, lng: number },
    title: string
}

export interface PopupCityMapProps {
    lang: Dictionary,
    mapMarkers: MapMarkers[],
    langType?: string
}

// GoogleMap (components/client/Map.tsx) already mounts its own
// GoogleMapProvider — wrapping it in a second one here used to bootstrap the
// Maps JS loader twice for the same page.
export default function PopupCityMap({lang, mapMarkers, langType}: PopupCityMapProps) {
    if (!mapMarkers.length) return null

    return <div className="mb-8">
        <h2 className="text-2xl font-semibold mb-3">{lang['Pop-up Cities']} 2025</h2>
        <LazyMapMount className="w-full h-[260px] mb-6 relative loading-bg rounded-lg">
            <GoogleMap langType={langType} markers={mapMarkers} center={mapMarkers[mapMarkers.length - 1].position}
                       defaultZoom={1}/>
            <a className={`${buttonVariants({
                variant: "secondary",
                size: "sm"
            })} absolute bottom-2 right-2 z-10 text-xs bg-white shadow`}
               href={`/map/popup2025/event`}>
                {lang['Browse on Map']} <i className="uil-expand-arrows-alt text-base"/>
            </a>
        </LazyMapMount>
    </div>
}