#!/usr/bin/env node
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import vm from 'node:vm'
import ts from 'typescript'

function load(path, imports) {
    const filename = fileURLToPath(new URL('../' + path, import.meta.url))
    const code = ts.transpileModule(readFileSync(filename, 'utf8'), {
        compilerOptions: {module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX}
    }).outputText
    const exports = {}
    vm.runInNewContext(code, {
        exports, process: {env: {}}, Date, URL,
        require(name) {
            if (name in imports) return imports[name]
            throw new Error('Unexpected import: ' + name)
        }
    }, {filename})
    return exports
}

const requests = []
const me = {id: '1234567890', name: null}
const mine = {id: 'mine', owner: me, start_time: '2026-11-13T09:00:00Z', end_time: '2026-11-13T10:00:00Z'}
const other = {...mine, id: 'other', owner: {id: 'other-user', name: null}}
const request = async (path, options) => {
    requests.push({path, options})
    if (path === '/events') {
        const query = new URLSearchParams()
        for (const [key, value] of Object.entries(options.params)) {
            if (value != null && value !== '') query.set(key, String(value))
        }
        // Match the API transport: absent filters would return everybody's public events.
        const filter = ['attendee_id', 'owner_id', 'co_host_id', 'starred_id'].find(key => query.has(key))
        return {data: filter && query.get(filter) === me.id ? [mine] : [mine, other]}
    }
    assert.equal(path, '/users/' + me.id + '/groups')
    return [{group: {id: 'my-group', name: 'test-community'}}]
}
const eventSdk = load('packages/sola-sdk/src/event/event.ts', {
    '../request': {request}, '../client': {}, '../place': {}
})
const groupSdk = load('packages/sola-sdk/src/group/group.ts', {'../request': {request}})
const utils = load('src/utils/index.ts', {
    'js-cookie': {}, '@sola/sdk': {}, 'js-sha3': {}, '@/libs/dayjs': {},
    '@/utils/payment_setting': {Payments: {}}, '@/lang': {}, '@/app/config': {}
})
const actions = {getCurrProfile: async () => me, getServerSideAuth: async () => 'test-session'}
const common = {
    '@/app/actions': actions,
    'next/navigation': {redirect: path => {throw new Error('Unexpected redirect: ' + path)}},
    '@sola/sdk': {...eventSdk, ...groupSdk},
    '@/utils': utils,
    '@/app/config': {CLIENT_MODE: 'test'}
}
for (const tab of ['attended', 'hosting', 'co-hosting', 'stared']) {
    requests.length = 0
    const loader = load('src/app/(normal)/my-events/' + tab + '/data.ts', common)
    const result = await loader.default()
    const events = result.attends ?? result.hosting ?? result.coHosting ?? result.stared
    assert(events?.length === 1 && events[0].id === 'mine', tab)
    assert(requests.every(r => r.options.authToken === 'test-session'), tab)
    assert(requests.every(r => Object.values(r.options.params).includes(me.id)), tab)
}
const calls = requests.length
await assert.rejects(eventSdk.getProfileEventByName({params: {name: null}}), /profile ID/)
await assert.rejects(eventSdk.getProfileEventByName({params: {name: ''}}), /profile ID/)
assert.equal(requests.length, calls, 'Missing identity must never issue an unfiltered events request')
await assert.rejects(groupSdk.getAvailableGroupsForEventHost({params: {profileName: null}}), /profile ID/)

const status = utils.setEventIsOwnerStatus({events: [mine, other], currProfile: me})
assert.equal(status[0].is_owner, true)
assert.equal(status[1].is_owner, false, 'Two nameless users must not share ownership')

requests.length = 0
const create = load('src/app/(normal)/event/[grouphandle]/create/data.ts', {
    ...common,
    '@/utils': {
        ...utils,
        getPrefillEventDateTime: () => ({initStartTime: new Date(), initEndTime: new Date()}),
        analyzeGroupMembershipAndCheckProfilePermissions: () => ({isOwner: true, isManager: true})
    },
    '@sola/sdk': {
        ...groupSdk,
        getGroupDetailByName: async () => ({id: 'group', name: 'test-community', timezone: 'Asia/Shanghai', venues: []})
    }
})
const draft = await create.default({params: {grouphandle: 'test-community'}})
assert.equal(draft.eventDraft.group_id, 'group')
assert.equal(draft.availableHost[0].id, me.id)
assert.equal(requests[0].path, '/users/' + me.id + '/groups')
console.log('PASS: nameless accounts load event creation and personal event tabs using IDs; missing IDs fail closed; ownership stays distinct.')
