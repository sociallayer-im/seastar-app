import type {MapPlace, Place} from '@sola/sdk'

/**
 * Opening a place in a map app. Places carry WGS-84 coordinates; Amap,
 * WeChat's map and Google's map of mainland China take GCJ-02 (China's
 * offset), converted here. A web
 * page cannot tell which apps are installed, so every link is one that works
 * either way: Amap's and Google's https links open their app when it is
 * there and the web map otherwise; Apple Maps is always on iOS; Android's
 * geo: link lets the phone offer whatever map apps it has.
 */
export type MapApp = 'amap' | 'google' | 'apple' | 'system'

export interface MapLink {
    app: MapApp
    href: string
}

export type MapPlatform = 'ios' | 'android' | 'desktop'

const A = 6378245.0
const EE = 0.006693421622965943

/**
 * Roughly mainland China (Hong Kong, Macau and Taiwan left out), for places
 * without a country_code. Hong Kong's border with Shenzhen runs along
 * 22.5°N, with the Lo Wu / Lok Ma Chau stretch a little north of it.
 */
export function inMainlandChina(lat: number, lng: number) {
    if (lng < 73.5 || lng > 135.1 || lat < 18.1 || lat > 53.6) return false
    if (lng > 113.83 && lng < 114.45 && lat > 22.13 && (lat < 22.505 || (lng > 114.03 && lng < 114.23 && lat < 22.53))) return false // Hong Kong
    if (lat > 22.1 && lat < 22.22 && lng > 113.52 && lng < 113.6) return false // Macau
    if (lat > 21.8 && lat < 25.4 && lng > 119.9 && lng < 122.1) return false // Taiwan
    return true
}

/** Whether a place's coordinates need China's offset for Amap and WeChat. */
export function usesGcj02(place: MapPlace) {
    if (place.latitude == null || place.longitude == null) return false
    if (place.country_code) return place.country_code === 'CN'
    return inMainlandChina(Number(place.latitude), Number(place.longitude))
}

/** WGS-84 → GCJ-02; callers decide whether the place needs it (usesGcj02). */
export function wgs84ToGcj02(lat: number, lng: number): [number, number] {
    const x = lng - 105.0
    const y = lat - 35.0
    let dLat = -100.0 + 2.0 * x + 3.0 * y + 0.2 * y * y + 0.1 * x * y + 0.2 * Math.sqrt(Math.abs(x))
    dLat += (20.0 * Math.sin(6.0 * x * Math.PI) + 20.0 * Math.sin(2.0 * x * Math.PI)) * 2.0 / 3.0
    dLat += (20.0 * Math.sin(y * Math.PI) + 40.0 * Math.sin(y / 3.0 * Math.PI)) * 2.0 / 3.0
    dLat += (160.0 * Math.sin(y / 12.0 * Math.PI) + 320 * Math.sin(y * Math.PI / 30.0)) * 2.0 / 3.0
    let dLng = 300.0 + x + 2.0 * y + 0.1 * x * x + 0.1 * x * y + 0.1 * Math.sqrt(Math.abs(x))
    dLng += (20.0 * Math.sin(6.0 * x * Math.PI) + 20.0 * Math.sin(2.0 * x * Math.PI)) * 2.0 / 3.0
    dLng += (20.0 * Math.sin(x * Math.PI) + 40.0 * Math.sin(x / 3.0 * Math.PI)) * 2.0 / 3.0
    dLng += (150.0 * Math.sin(x / 12.0 * Math.PI) + 300.0 * Math.sin(x / 30.0 * Math.PI)) * 2.0 / 3.0
    const radLat = lat / 180.0 * Math.PI
    const magic = 1 - EE * Math.sin(radLat) * Math.sin(radLat)
    const sqrtMagic = Math.sqrt(magic)
    dLat = (dLat * 180.0) / ((A * (1 - EE)) / (magic * sqrtMagic) * Math.PI)
    dLng = (dLng * 180.0) / (A / sqrtMagic * Math.cos(radLat) * Math.PI)
    return [lat + dLat, lng + dLng]
}

/** A stored place as a MapPlace; null when it says nothing a map could find. */
export function toMapPlace(place: Place | null | undefined): MapPlace | null {
    if (!place?.name) return null
    if (!place.address && (place.latitude == null || place.longitude == null)) return null
    return {
        id: place.id, name: place.name, address: place.address,
        latitude: place.latitude != null ? Number(place.latitude) : null,
        longitude: place.longitude != null ? Number(place.longitude) : null,
        country_code: place.country_code ?? null, amap_poi_id: place.amap_poi_id ?? null,
        google_place_id: place.google_place_id ?? place.data?.place_id ?? null,
    }
}

function hasCoords(place: MapPlace) {
    return place.latitude != null && place.longitude != null
}

/** Whether Amap is the first choice: places in mainland China. */
export function prefersAmap(place: MapPlace) {
    if (place.country_code) return place.country_code === 'CN'
    return hasCoords(place) && inMainlandChina(Number(place.latitude), Number(place.longitude))
}

export function mapPlatform(): MapPlatform {
    if (typeof navigator === 'undefined') return 'desktop'
    const ua = navigator.userAgent
    if (/iPhone|iPad|iPod/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return 'ios'
    if (/Android/i.test(ua)) return 'android'
    return 'desktop'
}

const fixed = (n: number) => n.toFixed(6)
const enc = encodeURIComponent

export function mapLink(app: MapApp, place: MapPlace): string | null {
    const lat = Number(place.latitude)
    const lng = Number(place.longitude)
    const coords = hasCoords(place)
    const text = [place.name, place.address].filter(Boolean).join(' ')
    switch (app) {
        case 'amap': {
            if (coords) {
                const [gLat, gLng] = usesGcj02(place) ? wgs84ToGcj02(lat, lng) : [lat, lng]
                return `https://uri.amap.com/marker?position=${fixed(gLng)},${fixed(gLat)}&name=${enc(place.name)}&src=sola&coordinate=gaode&callnative=1`
            }
            return text ? `https://uri.amap.com/search?keyword=${enc(place.address || place.name)}&src=sola&callnative=1` : null
        }
        case 'google': {
            // Google's street map of mainland China is drawn in GCJ-02 too: a
            // WGS-84 pin lands about 500 m off the building there.
            const [qLat, qLng] = usesGcj02(place) ? wgs84ToGcj02(lat, lng) : [lat, lng]
            const query = coords ? `${fixed(qLat)},${fixed(qLng)}` : text
            if (!query) return null
            const id = place.google_place_id ? `&query_place_id=${enc(place.google_place_id)}` : ''
            return `https://www.google.com/maps/search/?api=1&query=${enc(query)}${id}`
        }
        case 'apple':
            if (coords) return `https://maps.apple.com/?ll=${fixed(lat)},${fixed(lng)}&q=${enc(place.name)}`
            return text ? `https://maps.apple.com/?q=${enc(text)}` : null
        case 'system':
            if (coords) return `geo:${fixed(lat)},${fixed(lng)}?q=${fixed(lat)},${fixed(lng)}(${enc(place.name)})`
            return text ? `geo:0,0?q=${enc(text)}` : null
    }
}

/**
 * The map apps to offer for a place, first choice first: Amap for mainland
 * China, else Google, then the phone's own (Apple Maps on iOS, the geo:
 * chooser on Android), then the other of Amap/Google. `preferred` (the app
 * the viewer last used) moves to the front.
 */
export function mapLinks(place: MapPlace, platform: MapPlatform, preferred?: MapApp | null): MapLink[] {
    const own: MapApp[] = platform === 'ios' ? ['apple'] : platform === 'android' ? ['system'] : []
    let order: MapApp[] = prefersAmap(place) ? ['amap', ...own, 'google'] : ['google', ...own, 'amap']
    if (preferred && order.includes(preferred)) order = [preferred, ...order.filter(a => a !== preferred)]
    return order.flatMap(app => {
        const href = mapLink(app, place)
        return href ? [{app, href}] : []
    })
}

const PREFERRED_KEY = 'sola_map_app'

export function preferredMapApp(): MapApp | null {
    try {
        const v = localStorage.getItem(PREFERRED_KEY)
        return v === 'amap' || v === 'google' || v === 'apple' || v === 'system' ? v : null
    } catch {
        return null
    }
}

export function rememberMapApp(app: MapApp) {
    try {
        localStorage.setItem(PREFERRED_KEY, app)
    } catch {
        // private mode: nothing to remember
    }
}
