import {getSdkConfig} from '../client'
import {SolaSdkFunctionParams} from '../types'
import {request, requestOrNull} from '../request'
import {GroupFloorPlan, VenueAvailability, VenueDetail} from './types'
import {resolvePlaceId} from '../place'

/**
 * Venue detail. The endpoint is public, so the token is optional — pass it
 * when a signed-in user is viewing (server-side: getServerSideAuth()), both so
 * the request is attributed and so Next doesn't serve them a cached anonymous
 * response.
 */
export const getVenueDetailById = async function ({params: {venueId, authToken}, clientMode}: SolaSdkFunctionParams<{
    venueId: string,
    authToken?: string
}>) {
    return await requestOrNull<VenueDetail>(`/venues/${encodeURIComponent(venueId)}`, {
        authToken,
        clientMode,
        ...(authToken ? {noCache: true} : {})
    })
}

/**
 * A group's floor plan and its venues (public). `compact` leaves the static
 * layer out of the plan; draw it from `art_url` instead.
 */
export const getGroupFloorPlan = async function ({params: {groupId, authToken, compact}, clientMode}: SolaSdkFunctionParams<{
    groupId: string,
    authToken?: string,
    compact?: boolean
}>) {
    const plan = await requestOrNull<GroupFloorPlan>(`/groups/${encodeURIComponent(groupId)}/floor_plan${compact ? '?compact=1' : ''}`, {
        authToken,
        clientMode,
        ...(authToken ? {noCache: true} : {})
    })
    if (plan?.art_path) plan.art_url = `${getSdkConfig(clientMode).api}${plan.art_path}`
    return plan
}

const venueBody = (venue: Partial<VenueDetail>, placeId: string | null) => ({
    venue: {
        name: venue.name,
        capacity: venue.capacity,
        website: venue.website,
        about: venue.about,
        featured_image_url: venue.featured_image_url,
        place_id: placeId ?? venue.place_id,
        require_approval: venue.require_approval,
        group_id: venue.group_id,
        amenities: venue.amenities || undefined,
        tags: venue.tags || undefined,
        image_urls: venue.image_urls || undefined,
        track_ids: venue.track_ids || undefined,
        start_date: venue.start_date,
        end_date: venue.end_date,
        bookable: venue.bookable,
        floor_plan_zone: venue.floor_plan_zone
    }
})

export const createVenue = async function ({params: {venue, authToken}, clientMode}: SolaSdkFunctionParams<{
    venue: Partial<VenueDetail> & {name: string, group_id: string},
    authToken: string
}>) {
    const placeId = await resolvePlaceId({params: {...venue, authToken}, clientMode})
    const created = await request<VenueDetail>('/venues', {
        method: 'POST',
        clientMode,
        authToken,
        body: venueBody(venue, placeId)
    })

    if (venue.availabilities?.length) {
        await setVenueAvailability({params: {venueId: created.id, availabilities: venue.availabilities, authToken}, clientMode})
    }
    return created
}

export const updateVenue = async function ({params: {venue, authToken}, clientMode}: SolaSdkFunctionParams<{
    venue: Partial<VenueDetail> & {id: string},
    authToken: string
}>) {
    const placeId = await resolvePlaceId({params: {...venue, authToken}, clientMode})
    const updated = await request<VenueDetail>(`/venues/${venue.id}`, {
        method: 'PATCH',
        clientMode,
        authToken,
        body: venueBody(venue, placeId)
    })

    if (venue.availabilities) {
        await setVenueAvailability({params: {venueId: venue.id, availabilities: venue.availabilities, authToken}, clientMode})
    }
    return updated
}

export const removeVenue = async function ({params: {venueId, authToken}, clientMode}: SolaSdkFunctionParams<{
    venueId: string,
    authToken: string
}>) {
    await request(`/venues/${venueId}`, {
        method: 'DELETE',
        clientMode,
        authToken
    })
}

/**
 * Replaces the venue's whole availability set
 */
export const setVenueAvailability = async function ({params, clientMode}: SolaSdkFunctionParams<{
    venueId: string,
    availabilities: VenueAvailability[],
    authToken: string
}>) {
    return await request<VenueDetail>(`/venues/${params.venueId}/availability`, {
        method: 'POST',
        clientMode,
        authToken: params.authToken,
        body: {
            availabilities: params.availabilities.map(({id: _id, ...a}) => a)
        }
    })
}
