'use client'

import {useState} from 'react'
import {EventDraftType, EventRole, getAvailableGroupsForEventHost, Group, Profile} from '@sola/sdk'
import {CLIENT_MODE} from '@/app/config'
import {Dictionary} from '@/lang'
import {Input} from '@/components/shadcn/Input'
import {Badge} from '@/components/shadcn/Badge'
import {buttonVariants} from '@/components/shadcn/Button'
import DropdownMenu from '@/components/client/DropdownMenu'
import {cfImage, getAvatar} from '@/utils'
import useUploadAvatar from '@/hooks/useUploadAvatar'
import PersonSearch, {Found, foundLabel} from './PersonSearch'
import {blankPerson, liveRoles, roleOfAccount} from './roles'

/**
 * Who the event is presented as hosted by — one choice out of three, in a
 * dropdown:
 *
 *   the person who created it      (no role row)
 *   a group they manage            (a group_host row)
 *   someone else, person or organisation (a custom_host row)
 *
 * "Someone else" is what used to be a separate "Custom Host" field under the
 * host dropdown, where nothing said which of the two won when both were set.
 * It is for posting on another's behalf — a teacher, a partner organisation —
 * who may be a Sola account, a Sola group, or just a name and a picture.
 *
 * Choosing here only ever touches the two host rows. (The old dropdown reset
 * the whole role list when the creator was picked, which deleted every
 * co-host and speaker on save.)
 */
export default function EventHostInput({lang, availableHost, groupsOf, state: {event, setEvent}}: {
    lang: Dictionary
    /** The creator first; any groups after it are offered without a fetch. */
    availableHost: Array<Profile | Group>
    /** Whose managed groups to offer — loaded the first time the dropdown is
     *  opened, since most events are hosted by their creator and never need it. */
    groupsOf?: string | null
    state: { event: EventDraftType, setEvent: (event: EventDraftType) => void }
}) {
    const {uploadAvatar} = useUploadAvatar()
    const [notice, setNotice] = useState('')
    // Keeps the name field in place while it is momentarily empty mid-edit.
    const [naming, setNaming] = useState(false)

    const roles = event.event_roles || []
    const custom = liveRoles(roles).find(r => r.role === 'custom_host')
    const groupHost = liveRoles(roles).find(r => r.role === 'group_host')

    const [loaded, setLoaded] = useState<Group[] | null>(null)
    const [loading, setLoading] = useState(false)
    const loadGroups = async () => {
        if (!groupsOf || loaded || loading) return
        setLoading(true)
        try {
            setLoaded(await getAvailableGroupsForEventHost({params: {profileName: groupsOf}, clientMode: CLIENT_MODE}))
        } catch {
            // Leave it unloaded: opening the dropdown again retries.
        } finally {
            setLoading(false)
        }
    }

    const self = availableHost[0]
    const groups = [...availableHost.slice(1), ...(loaded || [])] as Group[]
    // A group host set by someone else is still an option for this editor.
    const foreignGroup = groupHost && !groups.some(g => String(g.id) === String(groupHost.item_id)) ? groupHost : null

    const selected: string = custom ? 'other' : groupHost ? `group:${groupHost.item_id}` : 'self'

    const withoutHosts = () => roles.filter(r => r.role !== 'custom_host' && r.role !== 'group_host')
    const setRoles = (next: EventRole[]) => setEvent({...event, event_roles: next})
    const setCustom = (patch: Partial<EventRole>) =>
        setRoles(roles.map(r => r === custom ? {...r, ...patch} : r))

    const roleLabel = (r: EventRole) =>
        r.role === 'co_host' ? lang['Co-Host'] : r.role === 'speaker' ? lang['Speaker'] : lang['Judge']

    const chooseSelf = () => { setNotice(''); setRoles(withoutHosts()) }
    const chooseGroup = (g: {id: string | number, nickname?: string | null, name?: string | null, image_url?: string | null}) => {
        // A group already listed as a co-host or guest cannot also be the
        // host: one entry per group, and the save would drop the second.
        const held = roleOfAccount(withoutHosts(), 'Group', String(g.id))
        if (held) {
            setNotice(lang['{name} is already on this event as {role}']
                .replace('{name}', g.nickname || g.name || '').replace('{role}', roleLabel(held)))
            return
        }
        setNotice('')
        setRoles([...withoutHosts(), {
            role: 'group_host', item_id: String(g.id), item_type: 'Group',
            display_name: g.nickname || g.name || '', image_url: g.image_url || null
        }])
    }
    const chooseOther = () => {
        if (custom) return
        setNaming(false)
        setRoles([...withoutHosts(), blankPerson('custom_host', '')])
    }

    const pickAccount = (profile: Found) => {
        const held = roleOfAccount(roles.filter(r => r !== custom), profile.kind, profile.id)
        if (held) {
            setNotice(lang['{name} is already on this event as {role}']
                .replace('{name}', foundLabel(profile))
                .replace('{role}', roleLabel(held)))
            return
        }
        setNotice('')
        setCustom({item_id: profile.id, item_type: profile.kind, display_name: foundLabel(profile), image_url: profile.image_url || null, email: null})
    }

    // One row per possible host. A dropdown rather than a list of radios: a
    // person who manages several groups would otherwise scroll past all of
    // them on every event.
    type HostOption = {
        key: string, id?: string | number | null, image?: string | null,
        name: string, tag?: string, hint?: string, choose: () => void
    }
    const options: HostOption[] = [
        ...(self ? [{key: 'self', id: self.id, image: self.image_url,
            name: (self as Profile).nickname || self.name, tag: lang['Profile'], choose: chooseSelf}] : []),
        ...groups.map(g => ({key: `group:${g.id}`, id: g.id, image: g.image_url,
            name: g.nickname || g.name, tag: lang['Group'], choose: () => chooseGroup(g)})),
        ...(foreignGroup ? [{key: `group:${foreignGroup.item_id}`, id: foreignGroup.item_id, image: foreignGroup.image_url,
            name: foreignGroup.display_name || '', tag: lang['Group'], choose: () => undefined}] : []),
        ...(loading ? [{key: 'loading', name: lang['Loading your groups…'], choose: () => undefined}] : []),
        {key: 'other', name: lang['Someone else'], hint: lang['Someone else hint'], choose: chooseOther},
    ]
    const current = options.find(o => o.key === selected) || options[0]

    const face = (o: HostOption) => <div className="flex items-center gap-2 min-w-0 flex-1">
        {o.key === 'loading'
            ? <i className="uil-spinner-alt animate-spin inline-block w-6 text-center text-gray-400 shrink-0"/>
            : o.key === 'other'
            ? <span className="w-6 h-6 rounded-full bg-gray-200 flex items-center justify-center shrink-0">
                <i className="uil-user text-xs text-gray-600"/>
            </span>
            : <img className="w-6 h-6 rounded-full object-cover shrink-0" alt=""
                   src={cfImage(getAvatar(o.id, o.image), {width: 48, height: 48, fit: 'cover'})}/>}
        <span className="min-w-0 truncate">{o.name}</span>
        {!!o.tag && <Badge variant="upcoming" className="shrink-0">{o.tag}</Badge>}
    </div>

    const customLinked = !!custom?.item_id
    const customNamed = !!custom && !customLinked && (naming || !!custom.display_name)

    return <div>
        <div className="text-xs text-gray-500 mb-2">{lang['Host explainer']}</div>
        <DropdownMenu options={options} valueKey="key" value={[current]}
                      onSelect={picked => picked[0]?.choose()}
                      renderOption={o => <div className="py-0.5 max-w-[420px]">
                          {face(o)}
                          {!!o.hint && <div className="text-xs text-gray-500 whitespace-normal mt-0.5 ml-8">{o.hint}</div>}
                      </div>}>
            <div className={`${buttonVariants({variant: 'secondary'})} w-full justify-between! items-center cursor-pointer font-normal`}
                 role="button" aria-label={lang['Host']} data-testid="host-select" onClick={loadGroups}>
                {face(current)}
                <i className="uil-angle-down text-lg shrink-0"/>
            </div>
        </DropdownMenu>
        {selected === 'other' && <div className="text-xs text-gray-500 mt-1.5">{lang['Someone else hint']}</div>}

        {!!custom &&
            <div className="mt-2 ml-2 pl-4 border-l-2 border-gray-200" data-testid="custom-host">
                {!customLinked && !customNamed &&
                    <PersonSearch lang={lang} placeholder={lang['Search an account, or type the host name']}
                                  onPickAccount={pickAccount}
                                  onPickName={name => { setNotice(''); setNaming(true); setCustom({display_name: name}) }}/>}

                {(customLinked || customNamed) &&
                    <div className="flex items-center gap-3">
                        <div className="relative w-10 h-10 shrink-0">
                            <img className="w-10 h-10 rounded-full object-cover" alt=""
                                 src={cfImage(getAvatar(custom.item_id, custom.image_url), {width: 80, height: 80, fit: 'cover'})}/>
                            {!customLinked &&
                                <button type="button" aria-label={lang['Change avatar']}
                                        onClick={() => uploadAvatar({onUploaded: url => setCustom({image_url: url})})}
                                        className="cursor-pointer absolute -bottom-1 -right-1 bg-background rounded-full w-5 h-5 shadow flex items-center justify-center">
                                    <i className="uil-camera text-xs"/>
                                </button>}
                        </div>
                        <div className="flex-1 min-w-0">
                            {customLinked
                                ? <>
                                    <div className="font-semibold text-sm truncate">{custom.display_name}</div>
                                    <div className="text-xs text-gray-500">{custom.item_type === 'Group' ? lang['Sola group'] : lang['Sola account']}</div>
                                </>
                                : <Input inputSize="md" className="w-full" value={custom.display_name || ''}
                                         aria-label={lang['Host name']} placeholder={lang['Host name']}
                                         onChange={e => setCustom({display_name: e.target.value})}/>}
                        </div>
                        <button type="button"
                                className="cursor-pointer shrink-0 text-xs font-semibold underline text-gray-600"
                                onClick={() => {
                                    setNaming(false)
                                    setCustom({item_id: null, item_type: 'User', display_name: '', image_url: null, email: ''})
                                }}>
                            {lang['Change']}
                        </button>
                    </div>}

                {customNamed &&
                    <div className="mt-2">
                        <Input inputSize="md" className="w-full" type="email" value={custom.email || ''}
                               aria-label={lang['Email (optional)']} placeholder={lang['Email (optional)']}
                               onChange={e => setCustom({email: e.target.value})}/>
                        <div className="text-xs text-gray-500 mt-1">{lang['Person email hint']}</div>
                    </div>}

            </div>}

        {!!notice && <div className="text-xs text-amber-700 mt-1.5" role="status">{notice}</div>}
    </div>
}
