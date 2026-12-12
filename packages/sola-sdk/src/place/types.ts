export interface Place {
    id: string
    name: string
    address: string | null
    latitude: number | null
    longitude: number | null
    description: string | null
    data: Record<string, any> | null  // jsonb; carries the Google Maps place_id
    created_at: string
    /** ISO country; 'CN' (mainland China) opens Amap first, else Google. */
    country_code?: string | null
    amap_poi_id?: string | null
    google_place_id?: string | null
}

/**
 * Where an event is, as pages show it and open it in a map app (the API's
 * `map_place`: the event's own place, else its venue's). Coordinates are
 * WGS-84.
 */
export interface MapPlace {
    id?: string
    name: string
    address: string | null
    latitude: number | null
    longitude: number | null
    country_code: string | null
    amap_poi_id: string | null
    google_place_id: string | null
}

/** A place found on Amap (GET /places/lookup), not yet saved. */
export interface PlaceCandidate extends Omit<MapPlace, 'id' | 'google_place_id'> {
    city?: string | null
}
