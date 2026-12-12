import {LocationInputProps} from "@/components/client/LocationInput/index"
import {Input} from "@/components/shadcn/Input"
import DropdownMenu, {DropdownTrigger} from "@/components/client/DropdownMenu"
import {useCallback, useEffect, useMemo, useState} from "react"
import {debounce} from '@/utils/debounce'
import {useMapsLibrary} from '@vis.gl/react-google-maps'
import {lookupPlaces, PlaceCandidate} from '@sola/sdk'
import {CLIENT_MODE} from '@/app/config'
import {getAuth} from '@/utils'

/** A row of the picker: Google's prediction, or a place found on Amap. */
type Option = google.maps.places.QueryAutocompletePrediction & {amap?: PlaceCandidate}

const CJK = /[\u3400-\u9fff]/
const AMAP_LINK = /https?:\/\/\S*amap\.com\S*/

// Amap covers mainland China, where Google often cannot be reached: asked
// for every search, and listed first for Chinese text or a pasted Amap link.
async function searchAmap(keyword: string): Promise<Option[]> {
    const authToken = getAuth()
    if (!authToken) return []
    try {
        const places = await lookupPlaces({params: {query: keyword, authToken}, clientMode: CLIENT_MODE})
        return places.map(place => ({
            description: place.name,
            place_id: `amap:${place.amap_poi_id || `${place.latitude},${place.longitude}`}`,
            structured_formatting: {main_text: place.name, secondary_text: place.address || ''},
            amap: place,
        }) as Option)
    } catch {
        return []
    }
}

export interface SelectVenue extends Omit<LocationInputProps, 'venues'> {
    onSwitchToCreateLocation: () => void
}

export default function SearchLocation({
    state: {event, setEvent},
    lang,
    onSwitchToCreateLocation
}: SelectVenue) {
    const placesLib = useMapsLibrary('places')
    const AutocompleteService = useMemo(() => {
        return !!placesLib && new placesLib.AutocompleteService()
    }, [placesLib])
    const placesService = useMemo(() => {
        return !!placesLib && new placesLib.PlacesService(document.querySelector('#gmap') as HTMLDivElement)
    }, [placesLib])

    const [predictions, setPredictions] = useState<Option[]>([])
    const dropdown: DropdownTrigger = {trigger: null}
    const sessionToken = useMemo(() => {
        return !!placesLib ? new placesLib.AutocompleteSessionToken() : undefined
    }, [placesLib])

    const handleSearch = useCallback(debounce(async (keyword: string) => {

        // check if the keyword is geo point
        const rex = /^-?\d+(\.\d+)?,-?\d+(\.\d+)?$/
        let customAddress: google.maps.places.QueryAutocompletePrediction | null = null
        if (rex.test(keyword)) {
            const [lat, lng] = keyword.split(',')
            customAddress = {
                description: `Use ${lat},${lng}`,
                structured_formatting: {
                    main_text: `${lat},${lng}`,
                    secondary_text: 'Custom Address'
                }
            } as google.maps.places.QueryAutocompletePrediction
        }

        const [google, amap] = await Promise.all([
            AutocompleteService
                ? AutocompleteService.getPlacePredictions({input: keyword, sessionToken: sessionToken})
                    .then((r: {predictions?: unknown[] | null}) => (r.predictions || []).filter((p: any) => !!p.place_id) as Option[])
                    .catch(() => [] as Option[])
                : Promise.resolve([] as Option[]),
            searchAmap(keyword),
        ])
        const amapFirst = CJK.test(keyword) || AMAP_LINK.test(keyword) || !google.length
        let res: Option[] = customAddress ? [customAddress] : []
        res = res.concat(amapFirst ? [...amap, ...google] : [...google, ...amap])
        setPredictions(res)
        !!res.length && dropdown.trigger && dropdown.trigger(true)
    }, 600), [AutocompleteService, sessionToken])

    const handleSelected = (prediction: Option) => {
        if (prediction.amap) {
            const place = prediction.amap
            setEvent({
                ...event,
                formatted_address: place.address || place.name,
                location: place.name,
                geo_lat: place.latitude,
                geo_lng: place.longitude,
                location_data: null,
                amap_poi_id: place.amap_poi_id,
                country_code: place.country_code,
            })
            return
        }
        if (!placesService) return

        if (!prediction.place_id) {
            // custom address
            const [lat, lng] = prediction.structured_formatting.main_text.split(',')
            setEvent({
                ...event,
                formatted_address: prediction.structured_formatting.main_text,
                location: prediction.structured_formatting.secondary_text,
                geo_lat: Number(lat),
                geo_lng: Number(lng),
                location_data: null,
                amap_poi_id: null,
                country_code: null
            })
        } else {
            // get place details
            placesService.getDetails({
                fields: ['geometry', 'formatted_address', 'name', 'place_id'],
                placeId: prediction.place_id
            }, (place: any) => {
                if (place) {
                    setEvent({
                        ...event,
                        formatted_address: place.formatted_address!,
                        location: prediction.structured_formatting.main_text!,
                        geo_lat: place.geometry?.location?.lat() || null,
                        geo_lng: place.geometry?.location?.lng() || null,
                        location_data: place.place_id || null,
                        amap_poi_id: null,
                        country_code: null
                    })
                }
            })
        }
    }

    const [keywords, setKeywords] = useState<string>('')
    useEffect(() => {
        if (keywords) {
            handleSearch(keywords)
        }
    }, [keywords])


    return <div className="w-full">
        <div id="gmap" className="w-0 h-0"/>
        <div className="w-full mb-8">
            <DropdownMenu
                trigger={dropdown}
                options={predictions}
                fixWidth={true}
                onSelect={(opts) => {
                    handleSelected(opts[0])
                }}
                value={[]}
                renderOption={(opt) => <div>
                    <div className="font-semibold">
                        {opt.structured_formatting.main_text}
                        {!!opt.amap && <span className="ml-2 text-xs font-normal text-gray-400">{lang['Amap']}</span>}
                    </div>
                    <div className="text-sm text-gray-500">{opt.structured_formatting.secondary_text}</div>
                </div>}
                valueKey={'place_id'}>
                <Input className="w-full"
                    onChange={e => {
                        setKeywords(e.target.value)
                        setEvent({...event, formatted_address: e.target.value})
                    }}
                    onFocus={() => !!predictions.length && dropdown.trigger && dropdown.trigger(true)}
                    placeholder={lang['Input address or geo point eg. 4071.1,-74.06']}
                    value={event.formatted_address || ''}
                    endAdornment={<i
                        className="uil-times-circle text-xl cursor-pointer"
                        onClick={onSwitchToCreateLocation}/>}
                />
            </DropdownMenu>
        </div>
        <div className="font-semibold mb-1">{lang['Custom Location Name']}</div>
        <Input className="w-full"
            placeholder={lang['Input a custom name for location']}
            value={event.location || ''}
            onChange={e => {
                setEvent({...event, location: e.target.value})
            }}
        />
    </div>
}
