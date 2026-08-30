'use client'

import CardEvent from "@/components/CardEvent"
import {useEffect, useMemo, useState, useRef} from 'react'
import {Dictionary} from '@/lang'
import GoogleMap, {GoogleMapMarkerProps} from '@/components/client/Map'
import {GroupDetail, EventWithJoinStatus} from '@sola/sdk'
import TopBar from '@/app/(normal)/map/[grouphandle]/TopBar'

interface GroupedEvents {
    [index: string]: EventWithJoinStatus[]
}

export interface EventMapProps {
    events: EventWithJoinStatus[]
    lang: Dictionary
    langType: string
    targetEventId?: string
    groupDetail: GroupDetail
}

export default function EventMap(props: EventMapProps) {
    const eventsHasLocation = useMemo(
        () => props.events.filter(event => event.place?.latitude && event.place?.longitude),
        [props.events]
    )
    const targetEvent = eventsHasLocation.find(event => event.id === props.targetEventId)

    // grouped event with same lat lng
    const groupedEvents = useMemo(() => eventsHasLocation.reduce((acc: GroupedEvents, event) => {
        const key = `${event.place?.latitude}_${event.place?.longitude}`
        if (!acc[key]) {
            acc[key] = []
        }
        acc[key].push(event)
        return acc
    }, {}), [eventsHasLocation])

    const eventBarRef = useRef<HTMLDivElement>(null)

    useEffect(() => {
        const handleScroll = (e: Event) => {
            eventBarRef.current!.scrollLeft = eventBarRef.current!.scrollLeft + (e as WheelEvent).deltaY
        }

        const a = setInterval(() => {
            if (!!eventBarRef.current) {
                eventBarRef.current?.addEventListener('wheel', handleScroll)
                clearInterval(a)
            }
        }, 100)

        return () => {
            clearInterval(a)
            eventBarRef.current?.removeEventListener('wheel', handleScroll)
        }
    }, [])

    const [currGroupEventsKey, setCurrGroupEventsKey] = useState<keyof GroupedEvents | undefined>(targetEvent
        ? `${targetEvent.place?.latitude}_${targetEvent.place?.longitude}`
        : Object.keys(groupedEvents)[0] as any)

    useEffect(() => {
        eventBarRef.current!.scrollLeft = 0
    }, [currGroupEventsKey])

    const center = targetEvent
        ? {lat: Number(targetEvent.place!.latitude!), lng: Number(targetEvent.place!.longitude!)}
        : !!eventsHasLocation[0]
            ? {lat: Number(eventsHasLocation[0]!.place!.latitude!), lng: Number(eventsHasLocation[0]!.place!.longitude!)}
            : {lat: -34.397, lng: 150.644}

    const mapMarkers = useMemo(() => Object.keys(groupedEvents).map((key: keyof typeof groupedEvents) => ({
        position: {lat: Number(groupedEvents[key][0].place!.latitude!), lng: Number(groupedEvents[key][0].place!.longitude!)},
        title: `${groupedEvents[key].length}${props.lang['Upcoming Events']}`,
        onClick: () => setCurrGroupEventsKey(key),
    } as GoogleMapMarkerProps)), [groupedEvents, props.lang])

    return <div className='w-full h-[calc(100svh-48px)] relative outline-hidden'>
        <GoogleMap
            center={center}
            markers={mapMarkers}
            langType={props.langType}/>

        <TopBar lang={props.lang} groupDetail={props.groupDetail} />

        {(!currGroupEventsKey || !groupedEvents[currGroupEventsKey].length) &&
            <div
                className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-white bg-black opacity-30 py-3 px-6 font-semibold rounded-full">
                No Items
            </div>
        }

        <div ref={eventBarRef}
             className="flex-row-item-center absolute bottom-3 py-3 max-w-[calc(100%-24px)] left-[50%] translate-x-[-50%] flex-nowrap overflow-auto">
            {
                !!currGroupEventsKey && groupedEvents[currGroupEventsKey].map((event, index) => {
                    return <CardEvent key={index}
                                      id={`event_${event.id}`}
                                      event={event}
                                      lang={props.lang}
                                      className="mr-3 h-[230px] max-w-[630px] w-[calc(100vw-24px)] shrink-0 grow-0"/>
                })
            }
        </div>
    </div>
}
