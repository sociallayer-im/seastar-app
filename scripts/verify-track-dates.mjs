import assert from 'node:assert/strict'
import { checkTrackSuitable } from '../src/utils/trackDates.ts'

const track = { start_date: '2026-11-29', end_date: '2026-11-29' }
const validate = (start_time, end_time) => checkTrackSuitable(
    { start_time, end_time, timezone: 'America/Los_Angeles' }, track, 'Hongkong'
)
assert.equal(validate('2026-11-29T06:00:00Z', '2026-11-29T08:30:00Z'), '')
assert.equal(validate('2026-11-28T16:00:00Z', '2026-11-29T15:59:59Z'), '')
assert.match(validate('2026-11-28T15:59:59Z', '2026-11-29T08:30:00Z'), /earlier/)
assert.match(validate('2026-11-29T06:00:00Z', '2026-11-29T16:00:00Z'), /later/)
