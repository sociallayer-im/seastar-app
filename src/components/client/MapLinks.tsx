'use client'

import {useEffect, useState} from 'react'
import type {MapPlace} from '@sola/sdk'
import {Dictionary} from '@/lang'
import ClickToCopy from '@/components/client/ClickToCopy'
import {Popover, PopoverContent, PopoverTrigger} from '@/components/shadcn/Popover'
import {MapApp, MapLink, mapLinks, mapPlatform, preferredMapApp, rememberMapApp, usesGcj02, wgs84ToGcj02} from '@/utils/maps'
import {wechatJsSdkAvailable, wechatReady} from '@/utils/wechatJsSdk'

/**
 * A place's address with "Navigate" (the best map app for the place and the
 * viewer) and the other map apps behind "Other maps". Inside WeChat on a
 * build with the JS-SDK (soda.fan), Navigate opens WeChat's own map, which
 * offers the phone's map apps; elsewhere it is a link (see utils/maps).
 */
export default function MapLinks({place, lang, showName = false, className}: {
    place: MapPlace
    lang: Dictionary
    /** Also show the place's name above the address. */
    showName?: boolean
    className?: string
}) {
    // Platform and the remembered app are only known in the browser; the
    // server renders the plain desktop order.
    const [links, setLinks] = useState<MapLink[]>(() => mapLinks(place, 'desktop'))
    const [inWechat, setInWechat] = useState(false)
    useEffect(() => {
        setLinks(mapLinks(place, mapPlatform(), preferredMapApp()))
        if (wechatJsSdkAvailable() && place.latitude != null && place.longitude != null) {
            setInWechat(true)
            wechatReady()
        }
    }, [place])

    const label: Record<MapApp, string> = {
        amap: lang['Amap'],
        google: lang['Google Maps'],
        apple: lang['Apple Maps'],
        system: lang['Map apps on this phone'],
    }
    const external = (link: MapLink) => link.app === 'system' ? {} : {target: '_blank', rel: 'noopener noreferrer'}
    const primary = links[0]

    const openInWechat = async (e: React.MouseEvent) => {
        if (!inWechat) return
        e.preventDefault()
        const wx = await wechatReady()
        if (!wx) {
            window.location.href = primary.href
            return
        }
        const wLat = Number(place.latitude)
        const wLng = Number(place.longitude)
        const [lat, lng] = usesGcj02(place) ? wgs84ToGcj02(wLat, wLng) : [wLat, wLng]
        wx.openLocation({latitude: lat, longitude: lng, name: place.name, address: place.address || '', scale: 16})
    }

    return <div className={className}>
        {showName && <div className="font-semibold text-base">{place.name}</div>}
        {!!place.address && <div className="text-gray-500 text-sm">{place.address}</div>}
        {!!primary &&
            <div className="flex flex-row flex-wrap items-center gap-x-3 gap-y-1 mt-1 text-xs">
                <a href={primary.href} {...external(primary)}
                   onClick={e => { rememberMapApp(primary.app); openInWechat(e) }}
                   className="inline-flex items-center gap-1 rounded-full bg-[#6CD7B2] text-white px-3 py-1 font-semibold">
                    <i className="uil-location-point"/>{lang['Navigate']}
                    <span className="font-normal opacity-90">· {inWechat ? lang['View map'] : label[primary.app]}</span>
                </a>
                {links.length > 1 &&
                    <Popover>
                        <PopoverTrigger asChild>
                            <button type="button" className="text-blue-400 cursor-pointer">{lang['Other maps']}</button>
                        </PopoverTrigger>
                        <PopoverContent align="start" className="w-48 p-1">
                            {(inWechat ? links : links.slice(1)).map(link =>
                                <a key={link.app} href={link.href} {...external(link)}
                                   onClick={() => rememberMapApp(link.app)}
                                   className="block rounded px-3 py-2 text-sm hover:bg-gray-100">
                                    {label[link.app]}
                                </a>)}
                        </PopoverContent>
                    </Popover>}
                {!!(place.address || place.name) &&
                    <ClickToCopy text={place.address || place.name} className="text-blue-400 cursor-pointer">
                        {lang['Copy Address']}
                    </ClickToCopy>}
            </div>}
    </div>
}
