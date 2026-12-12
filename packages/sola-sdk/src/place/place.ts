import {request} from '../request'
import {SolaSdkFunctionParams} from '../types'
import {Place, PlaceCandidate} from './types'

/**
 * Find-or-create by name: POSTing an existing name returns the existing
 * place (200) instead of erroring; a new name creates it (201).
 */
export const createPlace = async ({params, clientMode}: SolaSdkFunctionParams<{
    name: string
    address?: string | null
    latitude?: number | null
    longitude?: number | null
    description?: string | null
    data?: Record<string, any> | null  // e.g. {google_place_id: '...'}
    country_code?: string | null
    amap_poi_id?: string | null
    google_place_id?: string | null
    authToken: string
}>): Promise<Place> => {
    const {authToken, ...place} = params
    return await request<Place>('/places', {
        method: 'POST',
        body: {place},
        authToken,
        clientMode,
        noCache: true
    })
}

// Flat location fields as they appear on event/venue/marker drafts.
export interface DraftLocationFields {
    location?: string | null
    formatted_address?: string | null
    geo_lat?: number | string | null
    geo_lng?: number | string | null
    location_data?: string | null  // Google Maps place_id
    amap_poi_id?: string | null
    country_code?: string | null
}

/**
 * The backend stores location on a `places` table and only accepts `place_id`
 * on event/venue/marker writes. Resolve a draft's flat location fields to a
 * place_id (find-or-create server side); null when no location is set.
 */
export const resolvePlaceId = async ({params, clientMode}: SolaSdkFunctionParams<DraftLocationFields & {
    authToken: string
}>): Promise<string | null> => {
    if (!params.location) return null
    const place = await createPlace({
        params: {
            name: params.location,
            address: params.formatted_address ?? null,
            latitude: params.geo_lat != null ? Number(params.geo_lat) : null,
            longitude: params.geo_lng != null ? Number(params.geo_lng) : null,
            data: params.location_data ? {google_place_id: params.location_data} : null,
            google_place_id: params.location_data ?? null,
            amap_poi_id: params.amap_poi_id ?? null,
            country_code: params.country_code ?? null,
            authToken: params.authToken,
        },
        clientMode,
    })
    return place.id
}

/**
 * Places on Amap for the location picker: an Amap share link in `query`
 * resolves to its place, anything else is a keyword search near `region`
 * (a city). Nothing is saved until the picked one goes through createPlace.
 */
export const lookupPlaces = async ({params: {query, region, authToken}, clientMode}: SolaSdkFunctionParams<{
    query: string
    region?: string | null
    authToken: string
}>): Promise<PlaceCandidate[]> => {
    return await request<PlaceCandidate[]>('/places/lookup', {
        params: {query, ...(region ? {region} : {})},
        authToken,
        clientMode,
        noCache: true
    })
}
