import assert from 'node:assert/strict'
import {
    filterAndSortPopupCities,
    formatPopupCityDateRange,
    getPopupCityStatus,
} from '../src/utils/popupCity.ts'

// Date range formatting (timezone-independent calendar dates)
assert.equal(formatPopupCityDateRange('2026-11-29', '2026-12-18'), 'Nov 29 - Dec 18, 2026')
assert.equal(formatPopupCityDateRange('2026-11-29T00:00:00Z', '2026-12-18T00:00:00Z'), 'Nov 29 - Dec 18, 2026')
assert.equal(formatPopupCityDateRange('2026-11-11', '2027-01-03'), 'Nov 11, 2026 - Jan 03, 2027')
assert.equal(formatPopupCityDateRange('2025-08-28', '2028-08-27'), 'Aug 28, 2025 - Aug 27, 2028')
assert.equal(formatPopupCityDateRange(null, null), null)

const makeCity = (id, overrides = {}) => ({
    id,
    title: id,
    name: id,
    image_url: null,
    banner_image_url: null,
    location: null,
    start_date: null,
    end_date: null,
    group_tags: null,
    group_id: id,
    group: { id, name: id, nickname: id, image_url: null },
    ...overrides,
})

// Simulated "today" = Dec 7, 2026
const now = new Date(2026, 11, 7, 14, 0, 0)

const cities = [
    makeCity('edge-2026-past', { start_date: '2026-05-30', end_date: '2026-06-27' }),
    makeCity('prospera-long-ongoing', { start_date: '2025-08-28', end_date: '2028-08-27' }),
    makeCity('future-far', { start_date: '2027-06-01', end_date: '2027-06-30' }),
    makeCity('future-soon', { start_date: '2027-01-10', end_date: '2027-01-25' }),
    makeCity('eth-chiangmai-ongoing', { start_date: '2026-11-11', end_date: '2027-01-03' }),
    makeCity('mushenzhen-featured-ongoing', {
        start_date: '2026-11-29',
        end_date: '2026-12-18',
        group_tags: [':featured'],
    }),
    makeCity('past-older', { start_date: '2025-05-24', end_date: '2025-06-21' }),
    makeCity('unscheduled-featured', { group_tags: ['featured'] }),
]

// Status classification
assert.equal(getPopupCityStatus(cities[0], now), 'past')
assert.equal(getPopupCityStatus(cities[1], now), 'ongoing')
assert.equal(getPopupCityStatus(cities[2], now), 'upcoming')
assert.equal(getPopupCityStatus(cities[5], now), 'ongoing')
assert.equal(getPopupCityStatus(cities[7], now), 'unscheduled')

// 'all' order: Ongoing (featured first, then most recently started) -> Upcoming (soonest first) -> Past (most recently ended first)
assert.deepEqual(
    filterAndSortPopupCities(cities, 'all', now).map(c => c.id),
    [
        'mushenzhen-featured-ongoing',
        'unscheduled-featured',
        'eth-chiangmai-ongoing',
        'prospera-long-ongoing',
        'future-soon',
        'future-far',
        'edge-2026-past',
        'past-older',
    ],
)

// 'upcoming' sorts ascending (soonest first)
assert.deepEqual(
    filterAndSortPopupCities(cities, 'upcoming', now).map(c => c.id),
    ['future-soon', 'future-far'],
)

// 'ongoing' only returns ongoing cities, featured & newest first
assert.deepEqual(
    filterAndSortPopupCities(cities, 'ongoing', now).map(c => c.id),
    ['mushenzhen-featured-ongoing', 'eth-chiangmai-ongoing', 'prospera-long-ongoing'],
)

// 'past' sorts most recently ended first
assert.deepEqual(
    filterAndSortPopupCities(cities, 'past', now).map(c => c.id),
    ['edge-2026-past', 'past-older'],
)

console.log('verify-popup-city: all assertions passed')
