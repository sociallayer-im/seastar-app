'use client'

import dayjs from "@/libs/dayjs"
import {canonicalTimezone, standardTimezones} from "@/libs/timezones"
import {ReactElement, useEffect, useMemo, useRef, useState} from "react"
import {Popover, PopoverContent, PopoverTrigger} from "@/components/shadcn/Popover"
import {Input} from "@/components/shadcn/Input"

const zones_formatted = standardTimezones
    .flatMap((zone) => {
        try {
            const offset = dayjs.tz(new Date(), zone).utcOffset() / 60
            return [{label: `(GMT${offset >= 0 ? `+` + offset : offset}) ${zone}`, value: zone, offset}]
        } catch (error) {
            // Intl timezone support varies across browsers and OS versions.
            // One unsupported zone must not prevent the form from loading.
            if (error instanceof RangeError) return []
            throw error
        }
    })
    .sort((a, b) => {
        return a.offset - b.offset
    })


export default function TimezonePicker(props: {
    children?: ReactElement,
    value: string,
    onChange?: (value: string) => void
    className?: string
}) {
    const [searchValue, setSearchValue] = useState('')
    const [open, setOpen] = useState(false)

    const selectedTimezone = canonicalTimezone(props.value)
    const listRef = useRef<HTMLDivElement>(null)

    const zones_formatted_filtered = useMemo(() => {
        return zones_formatted
            .filter(zone => {
                return searchValue === selectedTimezone || zone.label.toLowerCase()
                    .includes(searchValue.toLowerCase())
            })
    }, [searchValue, selectedTimezone])

    // scroll to selected time
    useEffect(() => {
        if (open) {
            const interval = setInterval(() => {
                const content = listRef.current
                const selected = content?.querySelector('.selected')
                if (selected) {
                    const itemHeight = selected.clientHeight
                    const index = parseInt(selected.getAttribute('data-index') || '0')
                    content?.scrollTo({top: itemHeight * (index - 2), behavior: 'instant'})
                    clearInterval(interval)
                }
            }, 0)
            return () => clearInterval(interval)
        }
    }, [open])

    return <Popover open={open}>
        <PopoverTrigger onClick={() => {setOpen(true)}} className={props.className}>
            {props.children}
        </PopoverTrigger>
        <PopoverContent align="start" className="bg-background" onInteractOutside={() => {
            setOpen(false)
        }}>
            <div className="w-[360px] max-w-[calc(100vw-42px)]!">
                <Input placeholder={'Search...'}
                    startAdornment={<i className="uil-search text-lg"/>}
                    className="w-full mb-1"
                    value={searchValue}
                    onChange={e=> {setSearchValue(e.target.value)}} />
                <div className="max-h-[300px] overflow-auto" ref={listRef}>
                    {!zones_formatted_filtered.length && <div className="text-center py-2 text-gray-500">No Results</div>}
                    <div>
                        {zones_formatted_filtered.map((zone, index) => {
                            const selected = zone.value === selectedTimezone
                            return <div key={index}
                                data-index={index}
                                className={`${selected ? 'font-semibold bg-gray-100 selected ' : ''}cursor-pointer py-2 px-2 hover:bg-gray-200 active:scale-95 rounded-lg  whitespace-nowrap flex flex-row items-center`}
                                onClick={() => {
                                    props.onChange?.(zone.value)
                                    setOpen(false)
                                }}>
                                <span className={'w-10'}>{zone.label}</span>
                            </div>
                        })
                        }
                    </div>
                </div>
            </div>
        </PopoverContent>
    </Popover>
}


