'use client'

import { Track, VenueAvailability, VenueDetail, Weekday } from '@sola/sdk'

// Local UI state model: the form edits weekly timeslots + date overrides and
// converts to/from soon's VenueAvailability at the edges. (The old SDK-level
// VenueTimeslot/VenueOverride records no longer exist server-side; the
// timeslot shape lives in @/utils.)
export type VenueRole = 'all' | 'member' | 'manager'

export interface VenueOverride {
    id?: string
    day: string
    disabled: boolean
    start_at: string | null
    end_at: string | null
    role?: string | null
}

// The form draft carries flat location fields written by SearchVenueLocation;
// they are resolved to a place_id by the SDK write path.
export type VenueDraft = VenueDetail & LegacyVenueLocation
import { Dictionary } from '@/lang'
import { Input } from '@/components/shadcn/Input'
import { Button, buttonVariants } from '@/components/shadcn/Button'
import { Switch } from '@/components/shadcn/Switch'
import { useEffect, useState } from 'react'
import { getGroupFloorPlan, FloorPlan } from '@sola/sdk'
import { CLIENT_MODE } from '@/app/config'
import {
    categorizeTimeslotByWeekDay,
    checkTimeSlotOverlapInWeekDay,
    inValidStartEndTime,
    VenueTimeslot,
    LegacyVenueLocation
} from '@/utils'
import TimePicker from '@/components/client/TimePicker'
import DropdownMenu from '@/components/client/DropdownMenu'
import SearchVenueLocation from '@/components/client/SearchVenueLocation'
import GoogleMapProvider from '@/providers/GoogleMapProvider'
import Dayjs from '@/libs/dayjs'
import { scrollToErrMsg } from '@/components/client/Subscription/uilts'
import DisplayDateTime from '@/components/client/DisplayDateTime'
import useEditOverride from '@/app/(normal)/event/[grouphandle]/venues/edit/[venueid]/useEditOverride'
import useUploadImage from '@/hooks/useUploadImage'
import TracksFilter from '@/components/client/TracksFilter'

// ── Availability ↔ form-state conversion helpers ──────────────────────────

function weeklyAvailabilitiesToTimeslots(availabilities: VenueAvailability[]): VenueTimeslot[] {
    return availabilities
        .filter(a => !!a.day_of_week && !a.day)
        .flatMap((a): VenueTimeslot[] => {
            if (a.intervals.length === 0) {
                return [{ day_of_week: a.day_of_week as Weekday, disabled: true, start_at: '08:00', end_at: '20:00', role: a.role_required || 'all' }]
            }
            return a.intervals.map(([start_at, end_at]) => ({
                day_of_week: a.day_of_week as Weekday, disabled: false, start_at, end_at, role: a.role_required || 'all'
            }))
        })
}

function dateAvailabilitiesToOverrides(availabilities: VenueAvailability[]): VenueOverride[] {
    return availabilities
        .filter(a => !!a.day && !a.day_of_week)
        .map(a => ({
            id: a.id,
            day: a.day!,
            disabled: a.intervals.length === 0,
            start_at: a.intervals[0]?.[0] ?? null,
            end_at: a.intervals[0]?.[1] ?? null,
            role: a.role_required
        }))
}

function toAvailabilities(
    timeslotsByDay: Record<Weekday, VenueTimeslot[]>,
    overrides: VenueOverride[],
    enableTimeslots: boolean
): VenueAvailability[] {
    const weekly: VenueAvailability[] = enableTimeslots
        ? (Object.entries(timeslotsByDay) as [Weekday, VenueTimeslot[]][]).map(([day, slots]) => ({
            day_of_week: day,
            day: null,
            intervals: slots[0].disabled ? [] : slots.map(s => [s.start_at, s.end_at] as [string, string]),
            role_required: slots[0].role
        }))
        : []

    const dateSpecific: VenueAvailability[] = overrides.map(o => ({
        id: o.id,
        day_of_week: null,
        day: o.day,
        intervals: o.disabled ? [] : (o.start_at && o.end_at ? [[o.start_at, o.end_at]] as [string, string][] : []),
        role_required: o.role
    }))

    return [...weekly, ...dateSpecific]
}

// ──────────────────────────────────────────────────────────────────────────

const ROLE_OPTIONS: { value: VenueRole, label: string }[] = [
    { value: 'all', label: 'All' },
    { value: 'member', label: 'Member' },
    { value: 'manager', label: 'Manager' },
]

const getTargetRole = (role?: string | null) => {
    if (!role) return ROLE_OPTIONS[0]
    return ROLE_OPTIONS.find(option => option.value === role)
}

// Who a timeslot or override applies to. Shared with the override dialog.
export function VenueRoleSelect({role, onChange}: { role?: string | null, onChange: (role: VenueRole) => void }) {
    return <DropdownMenu
        onSelect={option => onChange(option[0].value)}
        value={[getTargetRole(role)!]}
        options={ROLE_OPTIONS}
        valueKey={'value'}
        renderOption={option => <div
            className="capitalize">{option.value}</div>}
    >
        <Input className="w-full flex-1 capitalize!"
            value={getTargetRole(role)!.label}
            readOnly
            endAdornment={<i
                className="uil-angle-down text-lg" />}
            placeholder={'role'} />
    </DropdownMenu>
}

export interface VenueFormProps {
    isDashboardPage?: boolean
    venueDetail: VenueDraft,
    tracks?: Track[]
    lang: Dictionary,
    onConfirm?: (venue: VenueDraft) => void,
}

export default function VenueForm({ tracks = [], lang, venueDetail, onConfirm, isDashboardPage }: VenueFormProps) {
    const { editOverride } = useEditOverride()
    const { uploadImage } = useUploadImage()

    const [draft, setDraft] = useState<VenueDraft>(venueDetail)
    // The group's floor plan zones, to say which one is this venue.
    const [zones, setZones] = useState<FloorPlan['zones']>([])
    useEffect(() => {
        if (!venueDetail.group_id) return
        getGroupFloorPlan({params: {groupId: venueDetail.group_id, compact: true}, clientMode: CLIENT_MODE})
            .then(res => setZones(res?.floor_plan?.zones || []))
            .catch(() => {})
    }, [venueDetail.group_id])
    const [enableTimeslots, setEnableTimeslots] = useState(
        !!(venueDetail.availabilities?.some(a => a.day_of_week && !a.day))
    )
    const [timeslots, setTimeslots] = useState(() =>
        categorizeTimeslotByWeekDay(weeklyAvailabilitiesToTimeslots(venueDetail.availabilities || []))
    )
    const [overrides, setOverrides] = useState<VenueOverride[]>(() =>
        dateAvailabilitiesToOverrides(venueDetail.availabilities || [])
    )

    const [titleError, setTitleError] = useState('')
    const [locationError, setLocationError] = useState('')
    const [showTracksFilter, setShowTracksFilter] = useState(!!draft.track_ids?.length)

    const toggleWeekdayTimeslotsDisable = (weekDay: Weekday) => {
        const newTimeslots = timeslots[weekDay].map(timeslot => {
            return { ...timeslot, disabled: !timeslot.disabled }
        })
        setTimeslots({ ...timeslots, [weekDay]: newTimeslots })
    }

    const updateTimeslot = (weekDay: Weekday, index: number, newtTimeslot: VenueTimeslot) => {
        const newTimeslots = timeslots[weekDay].map((timeslot, i) => {
            if (i === index) {
                return newtTimeslot
            }
            return timeslot
        })

        setTimeslots({ ...timeslots, [weekDay]: newTimeslots })
    }

    const addNewTimeslot = (weekDay: Weekday) => {
        const newTimeslots = [...timeslots[weekDay], {
            day_of_week: weekDay,
            disabled: false,
            start_at: '08:00',
            end_at: '20:00',
            role: 'all'
        }]
        setTimeslots({ ...timeslots, [weekDay]: newTimeslots })
    }

    const removeTimeslot = (weekDay: Weekday, index: number) => {
        const newTimeslots = timeslots[weekDay].filter((_, i) => i !== index)
        setTimeslots({ ...timeslots, [weekDay]: newTimeslots })
    }

    const handleConfirm = () => {
        // Validate from state, never from the DOM. This used to open with
        // `document.querySelector('.err-msg')` and bail out whenever any error was
        // on screen — but the two errors below are rendered with that same class
        // and are set by this very function. So once either one appeared, every
        // subsequent click hit the guard and returned *before* the re-validation
        // that would have cleared it: the message stayed up with a perfectly valid
        // address in the field, and saving silently did nothing until a reload.
        const nameError = !draft.name ? 'Please input the name of venue' : ''
        const addressError = !draft.formatted_address ? 'Please input location' : ''
        setTitleError(nameError)
        setLocationError(addressError)

        // The timeslot errors are the ones the old DOM guard was actually for.
        // They're rendered directly from this state, so recompute them here rather
        // than looking for the rendered nodes — and only when the weekly section is
        // on, since that's the only time it renders or gets sent (toAvailabilities).
        const hasTimeslotError = enableTimeslots
            && Object.values(timeslots).some(slots =>
                checkTimeSlotOverlapInWeekDay(slots)
                || slots.some(slot => inValidStartEndTime(slot.start_at, slot.end_at))
            )

        if (nameError || addressError || hasTimeslotError) {
            scrollToErrMsg()
            return
        }

        !!onConfirm && onConfirm({
            ...draft,
            availabilities: toAvailabilities(timeslots, overrides, enableTimeslots),
            image_urls: draft.image_urls?.filter(img => !!img.trim()) || [],
            amenities: draft.amenities?.filter(amenity => !!amenity.trim()) || []
        })
    }

    const addNewOverride = async () => {
        const emptyOverride = {
            day: Dayjs().format('YYYY/MM/DD'),
            disabled: false,
            start_at: '00:00',
            end_at: '23:59',
            role: 'all'
        } as VenueOverride

        const newOverride = await editOverride(emptyOverride, lang)
        if (!!newOverride) {
            setOverrides([...overrides, newOverride])
        }
    }

    const addAmenities = () => {
        setDraft({ ...draft, amenities: draft.amenities ? [...draft.amenities, ''] : [''] })
    }

    const removeAmenities = (index: number) => {
        const newDraft = [...(draft.amenities || [])]
        newDraft.splice(index, 1)
        setDraft({ ...draft, amenities: newDraft })
    }

    const addImage = (img: string) => {
        setDraft({ ...draft, image_urls: draft.image_urls ? [...draft.image_urls, img] : [img] })
    }

    const removeImage = (index: number) => {
        const newDraft = [...(draft.image_urls || [])]
        newDraft.splice(index, 1)
        setDraft({ ...draft, image_urls: newDraft })
    }

    return <div className="min-h-[calc(100svh-48px)] w-full">
        <div className="page-width-md min-h-[calc(100svh-48px)] px-3 pb-12! pt-0">
            {!isDashboardPage && <div className="py-6 font-semibold text-center text-xl">{lang['Edit Venue']}</div>}

            <div className="mb-4">
                <div className="font-semibold mb-1">{lang['Name of venue']}</div>
                <Input className="w-full" value={draft.name}
                    onChange={e => {
                        setDraft({ ...draft, name: e.target.value })
                    }} />
                {!!titleError && <div className="err-msg text-red-400 mt-3">{titleError}</div>}
            </div>

            <div className="mb-4">
                <div className="font-semibold mb-1">{lang['Default location']}</div>
                <GoogleMapProvider>
                    <SearchVenueLocation
                        state={{ draft, setDraft }}
                        lang={lang}
                    />
                </GoogleMapProvider>
                {!!locationError && <div className="err-msg text-red-400 mt-3">{locationError}</div>}
            </div>

            <div className="mb-4">
                <div className="font-semibold mb-1">{lang['Cover/Poster (Optional)']}</div>
                <div className="flex-row-item-center overflow-auto">
                    {
                        (draft.image_urls || []).map((img, index) => {
                            return <div key={index}
                                className='h-[170px] overflow-hidden flex mr-4 shrink-0 bg-[#f1f1f1] rounded-lg relative'>
                                <i className="uil-minus-circle text-2xl cursor-pointer absolute right-1 top-1 text-gray-400"
                                    onClick={() => removeImage(index)} />
                                <img src={img} alt="" className='h-[170px] w-auto' />
                            </div>
                        })
                    }
                    <div onClick={async () => {
                        const img = await uploadImage()
                        addImage(img)
                    }}
                        className="shrink-0 hover:brightness-95 rounded-lg cursor-pointer h-[170px] w-[170px] flex flex-col items-center justify-center bg-secondary">
                        <i className="uil-plus-circle text-3xl text-gray-400" />
                        {lang['Add a photo']}
                    </div>
                </div>
            </div>

            <div className="mb-4">
                <div className="font-semibold mb-1">{lang['Description (Optional)']}</div>
                <Input className="w-full" value={draft.about || ''}
                    onChange={e => setDraft({ ...draft, about: e.target.value })} />
            </div>

            <div className="mb-4">
                <div className="font-semibold mb-1">{lang['Venue Capacity (Optional)']}</div>
                <Input className="w-full"
                    placeholder={'Unlimited'}
                    onChange={e => {
                        setDraft({ ...draft, capacity: parseInt(e.target.value) })
                    }}
                    value={draft.capacity || ''}
                    type={'number'}
                    onWheel={(e) => e.currentTarget.blur()} />
            </div>

            <div className="mb-4">
                <div className="font-semibold mb-1">{lang['Booking Window (Optional)']}</div>
                <div className="text-xs text-gray-500 mb-2">
                    {lang['Restrict which dates this venue can be booked. Leave either side blank for no limit.']}
                </div>
                <div className="flex-row-item-center gap-3">
                    <Input type="date" className="flex-1" value={draft.start_date || ''}
                        onChange={e => setDraft({ ...draft, start_date: e.target.value || null })} />
                    <Input type="date" className="flex-1" value={draft.end_date || ''}
                        onChange={e => setDraft({ ...draft, end_date: e.target.value || null })} />
                </div>
            </div>

            <div className="mb-4">
                <div className="font-semibold mb-1">{lang['Amenities']}</div>
                {
                    (draft.amenities?.length ? draft.amenities : ['']).map((tag, index) => {
                        return <div key={index} className="flex-row-item-center w-full mb-3">
                            <Input value={tag} className="flex-1 mr-3"
                                onChange={event => {
                                    const newAmenities = [...(draft.amenities || [])]
                                    newAmenities[index] = event.target.value
                                    setDraft({ ...draft, amenities: newAmenities })
                                }}
                                placeholder="Enter amenities" />
                            {index === (draft.amenities || []).length - 1 &&
                                <i className="uil-plus-circle text-3xl text-green-500 cursor-pointer"
                                    onClick={addAmenities} />
                            }
                            {index !== (draft.amenities || []).length - 1 &&
                                <i onClick={() => removeAmenities(index)}
                                    className="uil-minus-circle text-3xl text-gray-500 cursor-pointer" />
                            }
                        </div>
                    })
                }
            </div>

            <div className="mb-4">
                <div className="font-semibold mb-1">{lang['Link (Optional)']}</div>
                <Input className="w-full" value={draft.website || ''}
                    onChange={(e) => setDraft({ ...draft, website: e.target.value })} />
            </div>

            <div className="my-8">
                <div className="flex-row-item-center justify-between">
                    <div className="font-semibold mb-1">{lang['Bookable']}</div>
                    <Switch onClick={() => setDraft({ ...draft, bookable: draft.bookable === false })}
                        checked={draft.bookable !== false} />
                </div>
                <div className="text-xs text-gray-500">{lang['Turn off for spaces that are shown on the floor plan but do not host events']}</div>
            </div>

            {(zones.length > 0 || !!draft.floor_plan_zone) &&
                <div className="my-8">
                    <div className="font-semibold mb-1">{lang['Area on the floor plan']}</div>
                    <select className="w-full h-10 rounded-lg bg-[#F8F8F8] px-3 text-sm outline-none"
                        aria-label={lang['Area on the floor plan']}
                        value={draft.floor_plan_zone || ''}
                        onChange={e => setDraft({ ...draft, floor_plan_zone: e.target.value || null })}>
                        <option value="">{lang['Not on the floor plan']}</option>
                        {zones.map(z => <option key={z.id} value={z.id}>{z.name}</option>)}
                        {!!draft.floor_plan_zone && !zones.some(z => z.id === draft.floor_plan_zone) &&
                            <option value={draft.floor_plan_zone}>{draft.floor_plan_zone}</option>}
                    </select>
                </div>
            }

            <div className="my-8 flex-row-item-center justify-between">
                <div className="font-semibold mb-1">{lang['Require Approval (Optional)']}</div>
                <Switch onClick={() => {
                    setDraft({ ...draft, require_approval: !draft.require_approval })
                }}
                    checked={!!draft.require_approval} />
            </div>

            <div className='my-8'>
                <div className="flex-row-item-center justify-between">
                    <div className="font-semibold mb-1">{lang['Specify Programs (Optional)']}</div>
                    <Switch onClick={() => {
                        if (showTracksFilter) {
                            setDraft({ ...draft, track_ids: [] })
                        }
                        setShowTracksFilter(!showTracksFilter)
                    }}
                        checked={showTracksFilter} />
                </div>
                <div className="text-xs text-gray-500 mb-2">
                    {lang['Only program members can see and select this venue to create events. You can manager program members in the program setting page. ']}
                </div>
                {showTracksFilter && (
                    <div className="mb-4">
                        <TracksFilter
                            multiple={true}
                            lang={lang}
                            allowResetBtn={false}
                            tracks={tracks}
                            values={draft.track_ids || []}
                            onSelect={(trackIds) => {
                                setDraft({ ...draft, track_ids: trackIds || [] })
                            }}
                        />
                    </div>
                )}
            </div>



            <div className="mb-4">
                <div className="font-semibold mb-2">{lang['Opening Hours']}</div>
                <div
                    className="flex-row-item-center justify-between w-full border border-gray-200 rounded-lg  px-3 py-2 mb-2">
                    <div>
                        <div className="text-sm font-semibold mb-1">7/24 Hours</div>
                        <div className="text-xs text-gray-500">Opening all the time</div>
                    </div>
                    {!enableTimeslots
                        ? <i className="uil-check-circle text-green-500 text-2xl" />
                        : <i className="uil-circle text-gray-300 text-2xl cursor-pointer"
                            onClick={() => setEnableTimeslots(false)} />
                    }
                </div>

                <div
                    className="w-full border border-gray-200 rounded-lg px-3 py-3">
                    <div className="flex-row-item-center justify-between w-full">
                        <div>
                            <div className="text-sm font-semibold mb-1">Timeslots</div>
                            <div className="text-xs text-gray-500">Opening within specific timeslots</div>
                        </div>
                        {enableTimeslots
                            ? <i className="uil-check-circle text-green-500 text-2xl" />
                            : <i className="uil-circle text-gray-300 text-2xl cursor-pointer"
                                onClick={() => setEnableTimeslots(true)} />
                        }
                    </div>

                    {enableTimeslots &&
                        (Object.keys(timeslots) as Weekday[]).map((weekDay, index) => {
                            return <div key={index} className="mt-3 border rounded-lg p-3">
                                <div className="flex-row-item-center justify-between  text-sm">
                                    <div className="font-semibold capitalize">{weekDay}</div>
                                    <div className="flex-row-item-center">
                                        <div className="mr-2">Closed</div>
                                        <Switch
                                            onClick={() => toggleWeekdayTimeslotsDisable(weekDay)}
                                            checked={timeslots[weekDay][0]!.disabled} />
                                    </div>
                                </div>
                                {
                                    timeslots[weekDay].map((timeslot, i) => {
                                        const style = timeslot.disabled
                                            ? { opacity: '0.4', pointerEvents: 'none' as any }
                                            : undefined
                                        return <div key={i + weekDay}>
                                            <div style={style}
                                                className="flex flex-row items-center pb-3 px-2 mt-3 rounded-sm bg-gray-50">
                                                <div
                                                    className="flex sm:flex-row flex-col flex-wrap sm:items-center flex-1 mr-2">
                                                    <div className="flex-row-item-center mt-3 flex-1 text-sm">
                                                        <div className="w-16 text-center">From</div>
                                                        <TimePicker
                                                            onChange={(time) => {
                                                                const newtTimeslot = { ...timeslot, start_at: time }
                                                                updateTimeslot(weekDay, i, newtTimeslot)
                                                            }}
                                                            initTime={timeslot.start_at || ''} />
                                                    </div>
                                                    <div className="flex-row-item-center mt-3 flex-1 text-sm">
                                                        <div className="w-16 text-center">To</div>
                                                        <TimePicker
                                                            onChange={(time) => {
                                                                const newtTimeslot = { ...timeslot, end_at: time }
                                                                updateTimeslot(weekDay, i, newtTimeslot)
                                                            }}
                                                            initTime={timeslot.end_at || ''} />
                                                    </div>
                                                    <div className="flex-row-item-center mt-3 flex-1 text-sm">
                                                        <div className="min-w-16 text-center">For</div>
                                                        <VenueRoleSelect role={timeslot.role}
                                                            onChange={role => updateTimeslot(weekDay, i, {...timeslot, role})} />
                                                    </div>
                                                </div>
                                                {i === timeslots[weekDay].length - 1 &&
                                                    <i className="uil-plus-circle text-3xl text-green-500 cursor-pointer mt-3 mr-1"
                                                        onClick={() => addNewTimeslot(weekDay)} />
                                                }
                                                {timeslots[weekDay].length !== 1 &&
                                                    <i onClick={() => removeTimeslot(weekDay, i)}
                                                        className="uil-minus-circle text-gray-500 text-3xl mt-3 cursor-pointer" />
                                                }
                                            </div>

                                            {inValidStartEndTime(timeslots[weekDay][i].start_at, timeslots[weekDay][i].end_at) &&
                                                <div className="err-msg text-red-400 text-sm mt-3">
                                                    {lang['Start time must be before end time']}
                                                </div>
                                            }
                                        </div>
                                    })
                                }

                                {checkTimeSlotOverlapInWeekDay(timeslots[weekDay])
                                    && <div className="err-msg text-red-400 text-sm mt-3">Timeslot overlap</div>
                                }
                            </div>
                        })
                    }
                </div>
            </div>

            <div className="mb-4">
                <div className="font-semibold mb-1">{lang['Overrides']}</div>
                <div className="text-sm text-gray-500 mb-2">
                    {lang['Add dates when your availability changes from your daily hours.']}
                </div>
                <div className="grid grid-cols-1 gap-3">
                    {
                        overrides.map((override, index) => {
                            return <div key={index} className="flex-row-item-center w-full">
                                <div onClick={async () => {
                                    const newOverride = await editOverride(override, lang)
                                    if (newOverride) {
                                        const newOverrides = [...overrides]
                                        newOverrides[index] = newOverride
                                        setOverrides(newOverrides)
                                    }
                                }}
                                    className={`${buttonVariants({ variant: 'secondary' })} flex-1 mr-3 justify-between h-auto!`}>
                                    <div className="font-normal">
                                        <div className={"font-semibold"}>
                                            <DisplayDateTime dataTimeStr={override.day} format={'MMMM DD, YYYY'} />
                                        </div>
                                        <div className="text-xs text-gray-500 capitalize">
                                            {!!override.start_at &&
                                                <span className="mr-1">Form {override.start_at}</span>}
                                            {!!override.end_at && <span className="mr-1">To {override.end_at}</span>}
                                            <span>{override.disabled ? 'Disable' : 'Enable'} for {override.role}</span>
                                        </div>
                                    </div>

                                    <i className="uil-edit-alt" />
                                </div>
                                <i className="uil-minus-circle text-3xl text-gray-500 cursor-pointer"
                                    onClick={() => setOverrides(overrides.filter((_, i) => i !== index))} />
                            </div>
                        })
                    }
                </div>
                <Button variant={'secondary'} className='mt-3' onClick={addNewOverride}>
                    <i className="uil-plus-circle text-xl" />
                    {lang['Add new Override']}
                </Button>
            </div>

            <div className="mt-6 flex-row-item-center justify-center">
                {!isDashboardPage &&
                    <Button variant={'secondary'} className="mr-3 flex-1" onClick={() => {
                        window.history.go(-1)
                    }}>{lang['Back']}</Button>
                }

                <Button variant={'primary'}
                    onClick={handleConfirm}
                    className="mr-3 flex-1">{lang['Save']}</Button>
            </div>
        </div>
    </div>
}