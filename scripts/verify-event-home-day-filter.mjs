#!/usr/bin/env node
import assert from 'node:assert/strict'
import {
    buildSingleDayFilter,
    clearDayFilter,
    formatWeekMonthHeader,
    getSelectedSingleDay,
    getTodayYmd,
    getWeekDays,
    shiftYmd,
} from '../src/utils/eventHomeDayFilter.ts'

// 1. getWeekDays: Mon-Sun containing anchorYmd
{
    const expected = [
        {ymd: '2026-12-07', dayNum: '07', weekday: 'Mon'},
        {ymd: '2026-12-08', dayNum: '08', weekday: 'Tue'},
        {ymd: '2026-12-09', dayNum: '09', weekday: 'Wed'},
        {ymd: '2026-12-10', dayNum: '10', weekday: 'Thu'},
        {ymd: '2026-12-11', dayNum: '11', weekday: 'Fri'},
        {ymd: '2026-12-12', dayNum: '12', weekday: 'Sat'},
        {ymd: '2026-12-13', dayNum: '13', weekday: 'Sun'},
    ]
    // Monday anchor
    assert.deepEqual(getWeekDays('2026-12-07'), expected)
    // Mid-week anchor
    assert.deepEqual(getWeekDays('2026-12-10'), expected)
    // Sunday anchor must stay in the same Mon-Sun week
    assert.deepEqual(getWeekDays('2026-12-13'), expected)

    // Cross-month and cross-year boundary
    const yearBoundary = getWeekDays('2026-12-31')
    assert.equal(yearBoundary.length, 7)
    assert.deepEqual(yearBoundary[0], {ymd: '2026-12-28', dayNum: '28', weekday: 'Mon'})
    assert.deepEqual(yearBoundary[3], {ymd: '2026-12-31', dayNum: '31', weekday: 'Thu'})
    assert.deepEqual(yearBoundary[4], {ymd: '2027-01-01', dayNum: '01', weekday: 'Fri'})
    assert.deepEqual(yearBoundary[6], {ymd: '2027-01-03', dayNum: '03', weekday: 'Sun'})

    // Leap year boundary
    const leapWeek = getWeekDays('2028-02-29')
    assert.deepEqual(leapWeek[0], {ymd: '2028-02-28', dayNum: '28', weekday: 'Mon'})
    assert.deepEqual(leapWeek[1], {ymd: '2028-02-29', dayNum: '29', weekday: 'Tue'})
    assert.deepEqual(leapWeek[2], {ymd: '2028-03-01', dayNum: '01', weekday: 'Wed'})
    assert.deepEqual(leapWeek[6], {ymd: '2028-03-05', dayNum: '05', weekday: 'Sun'})

    assert.throws(() => getWeekDays('2026-02-30'))
}

// 2. getSelectedSingleDay
{
    assert.equal(getSelectedSingleDay('2026-12-07', '2026-12-07', 'America/Los_Angeles'), '2026-12-07')
    assert.equal(getSelectedSingleDay('2026-12-07', '2026-12-07'), '2026-12-07')
    assert.equal(getSelectedSingleDay('2026-12-07', '2026-12-13', 'UTC'), null)
    assert.equal(getSelectedSingleDay('2026-12-07', undefined, 'UTC'), null)
    assert.equal(getSelectedSingleDay(undefined, '2026-12-07', 'UTC'), null)
    assert.equal(getSelectedSingleDay(undefined, undefined, 'UTC'), null)
    assert.equal(getSelectedSingleDay('2026-02-30', '2026-02-30', 'UTC'), null)
    assert.equal(getSelectedSingleDay('2026-12-07T00:00:00Z', '2026-12-07T00:00:00Z', 'UTC'), null)
}

// 3. buildSingleDayFilter
{
    const base = {
        group_id: 'grp_123',
        collection: 'upcoming',
        timezone: 'Asia/Tokyo',
        tags: ['workshop'],
        venue_id: 'ven_1',
        page: 3,
    }
    const next = buildSingleDayFilter(base, '2026-12-01', 'America/New_York')
    assert.deepEqual(next, {
        group_id: 'grp_123',
        collection: undefined,
        timezone: 'America/New_York',
        tags: ['workshop'],
        venue_id: 'ven_1',
        start_date: '2026-12-01',
        end_date: '2026-12-01',
        page: 1,
    })
    // Original object is not mutated
    assert.equal(base.collection, 'upcoming')
    assert.equal(base.page, 3)
    // Round-trip with getSelectedSingleDay
    assert.equal(getSelectedSingleDay(next.start_date, next.end_date, next.timezone), '2026-12-01')

    // Preserves existing timezone when timezone arg is omitted
    const pastBase = {group_id: 'grp_123', collection: 'past', timezone: 'Europe/Berlin', page: 2}
    const futureFromPast = buildSingleDayFilter(pastBase, '2027-01-15')
    assert.equal(futureFromPast.collection, undefined)
    assert.equal(futureFromPast.timezone, 'Europe/Berlin')
    assert.equal(futureFromPast.start_date, '2027-01-15')
    assert.equal(futureFromPast.end_date, '2027-01-15')
    assert.equal(futureFromPast.page, 1)
}

// 4. clearDayFilter
{
    const active = {
        group_id: 'grp_123',
        collection: undefined,
        start_date: '2026-12-07',
        end_date: '2026-12-07',
        tags: ['ai'],
        page: 4,
    }
    const clearedDefault = clearDayFilter(active)
    assert.deepEqual(clearedDefault, {
        group_id: 'grp_123',
        collection: 'upcoming',
        start_date: undefined,
        end_date: undefined,
        tags: ['ai'],
        page: 1,
    })
    assert.equal(getSelectedSingleDay(clearedDefault.start_date, clearedDefault.end_date), null)

    const clearedPast = clearDayFilter(active, 'past')
    assert.equal(clearedPast.collection, 'past')
    assert.equal(clearedPast.start_date, undefined)
    assert.equal(clearedPast.end_date, undefined)
    assert.equal(clearedPast.page, 1)
    // Original object is not mutated
    assert.equal(active.start_date, '2026-12-07')
}

// 5. shiftYmd, getTodayYmd, formatWeekMonthHeader
{
    assert.equal(shiftYmd('2026-12-07', -7), '2026-11-30')
    assert.equal(shiftYmd('2026-12-28', 7), '2027-01-04')

    const instant = new Date('2026-12-07T02:00:00Z')
    assert.equal(getTodayYmd('America/Los_Angeles', instant), '2026-12-06')
    assert.equal(getTodayYmd('Asia/Shanghai', instant), '2026-12-07')
    assert.equal(getTodayYmd('UTC', instant), '2026-12-07')

    assert.equal(formatWeekMonthHeader(getWeekDays('2026-12-07'), 'en'), 'Dec 2026')
    assert.equal(formatWeekMonthHeader(getWeekDays('2026-12-02'), 'en'), 'Nov – Dec 2026')
    assert.equal(formatWeekMonthHeader(getWeekDays('2026-12-31'), 'en'), 'Dec 2026 – Jan 2027')
    assert.equal(formatWeekMonthHeader(getWeekDays('2026-12-07'), 'zh'), '2026年12月')
    assert.equal(formatWeekMonthHeader(getWeekDays('2026-12-31'), 'zh'), '2026年12月 – 2027年1月')
}

console.log('PASS: all eventHomeDayFilter assertions passed.')
