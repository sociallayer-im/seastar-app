'use client'

import GoogleMapProvider from "@/providers/GoogleMapProvider"
import {
    Map,
    AdvancedMarker,
    useMap,
    useApiIsLoaded,
    useAdvancedMarkerRef,
    MapMouseEvent
} from '@vis.gl/react-google-maps'
import {MarkerClusterer} from '@googlemaps/markerclusterer'
import type {Marker as ClusterableMarker} from '@googlemaps/markerclusterer'
import {Button} from '@/components/shadcn/Button'
import {useMemo, useState, useEffect, useRef} from 'react'

export interface GoogleMapMarkerProps {
    position: { lat: number, lng: number }
    title: string,
    pinIcon?: string
    onClick?: () => void
}

export interface GoogleMapProps {
    center?: { lat: number, lng: number }
    onReady?: () => void
    defaultZoom?: number
    markers: GoogleMapMarkerProps[]
    langType?: string
    style?: React.CSSProperties
}

export default function GoogleMap(props: GoogleMapProps) {
    return <GoogleMapProvider langType={props.langType}>
        <GoogleMapInner {...props}></GoogleMapInner>
    </GoogleMapProvider>
}

export function GoogleMapInner({
                                   center = {lat: -34.397, lng: 150.644},
                                   markers,
                                   style,
                                   onReady,
                                   defaultZoom = 15
                               }: GoogleMapProps) {
    const [mapCenter, setMapCenter] = useState(center)
    const [pickingLocation, setPickingLocation] = useState(false)

    // Bare readiness flag — the map itself never calls the Geocoding API, so
    // there's no reason to pull that library's JS just to know the core SDK
    // finished loading. useApiIsLoaded only depends on the bootstrap loader
    // that's fetched regardless.
    const apiLoaded = useApiIsLoaded()
    useEffect(() => {
        if (apiLoaded) {
            !!onReady && onReady()
        }
    }, [apiLoaded])

    const markersToShow = useMemo(() => {
        // set the layer of center marker to the top
        const centerMarker = markers.find(marker => marker.position.lat === mapCenter.lat && marker.position.lng === mapCenter.lng)
        if (centerMarker) {
            return [...markers.filter(marker => marker !== centerMarker), centerMarker]
        } else {
            return markers
        }
    }, [markers, mapCenter])

    const selectedMarker = markers.find(marker => marker.position.lat === mapCenter.lat && marker.position.lng === mapCenter.lng)

    const handleMapClick = (e: MapMouseEvent) => {
        const location = e.detail.latLng
        window.postMessage({type: 'picked-location', location}, window.location.origin)
        setPickingLocation(false)
    }

    useEffect(() => {
        if (typeof window === 'undefined') return
        const handlePickLocation = (e: MessageEvent) => {
            if (e.data.type === 'pick-location') {
                setPickingLocation(true)
            }
        }

        window.addEventListener('message', handlePickLocation)
        return () => {
            window.removeEventListener('message', handlePickLocation)
        }
    }, [])

    return apiLoaded ? <Map mapId="e2f9ddc0facd5a80"
                               style={style}
                               defaultCenter={mapCenter}
                               defaultZoom={defaultZoom}
                               onClick={pickingLocation ? handleMapClick : undefined}
                               className={pickingLocation ? 'picking-location' : undefined}
                               disableDefaultUI>
        <ClusteredMarkers
            markers={markersToShow}
            selectedMarker={selectedMarker}
            onMarkerClick={marker => setMapCenter(marker.position)}/>
    </Map> : null
}

// Groups markers into clusters once a page's marker count grows past a
// handful — the group map page can carry up to 100 unclustered pins, which
// was rendering 100 real DOM-heavy AdvancedMarker/Button nodes at once.
function ClusteredMarkers({markers, selectedMarker, onMarkerClick}: {
    markers: GoogleMapMarkerProps[],
    selectedMarker?: GoogleMapMarkerProps,
    onMarkerClick: (marker: GoogleMapMarkerProps) => void
}) {
    const map = useMap()
    const clusterer = useRef<MarkerClusterer | null>(null)
    const [markerRefs, setMarkerRefs] = useState<Record<string, ClusterableMarker>>({})

    useEffect(() => {
        if (!map) return
        clusterer.current = new MarkerClusterer({map})
        return () => {
            clusterer.current?.clearMarkers()
            clusterer.current = null
        }
    }, [map])

    useEffect(() => {
        if (!clusterer.current) return
        clusterer.current.clearMarkers()
        clusterer.current.addMarkers(Object.values(markerRefs))
    }, [markerRefs])

    const setMarkerRef = (marker: ClusterableMarker | null, key: string) => {
        setMarkerRefs(prev => {
            if ((marker && prev[key]) || (!marker && !prev[key])) return prev
            if (marker) return {...prev, [key]: marker}
            const {[key]: _removed, ...rest} = prev
            return rest
        })
    }

    return <>
        {markers.map((marker, index) => {
            const key = JSON.stringify(marker.position) + index
            const selected = selectedMarker?.title === marker.title
            return <MapMarker
                key={key}
                markerKey={key}
                onClick={() => onMarkerClick(marker)}
                marker={marker}
                selected={selected}
                setMarkerRef={setMarkerRef}/>
        })}
    </>
}

export function MapMarker({marker, selected, onClick, markerKey, setMarkerRef}: {
    marker: GoogleMapMarkerProps,
    selected: boolean,
    onClick?: () => void
    markerKey?: string
    setMarkerRef?: (marker: ClusterableMarker | null, key: string) => void
}) {
    const map = useMap()
    const [markerRef, advancedMarker] = useAdvancedMarkerRef()

    useEffect(() => {
        if (!setMarkerRef || !markerKey) return
        setMarkerRef(advancedMarker, markerKey)
        return () => setMarkerRef(null, markerKey)
    }, [advancedMarker, markerKey])

    const handleClick = () => {
        if (map) {
            map.panTo(marker.position)
        }
        onClick && onClick()
        !!marker.onClick && marker.onClick()
    }

    return <AdvancedMarker
        ref={markerRef}
        clickable={true}
        onClick={handleClick}
        position={marker.position}>
        <div className="flex flex-col items-center">
            <Button
                style={selected ? {background: 'linear-gradient(276deg,#f7df3a -18.27%,#d2f8e8 59.84%)'} : undefined}
                className="text-sm border bg-background!"
                variant='secondary'
                size="sm"
            >
                <div className="text-ellipsis whitespace-nowrap overflow-hidden">
                    {marker.title}
                </div>
            </Button>
            <img className="w-[18px] h-auto" src={marker.pinIcon || '/images/map_marker.png'} alt=""/>
        </div>
    </AdvancedMarker>
}
