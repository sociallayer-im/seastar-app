'use client'

import {useState} from 'react'
import {EventDraftType, EventRole, Group, Profile} from '@sola/sdk'
import {Dictionary} from '@/lang'
import {Input} from '@/components/shadcn/Input'
import {Badge} from '@/components/shadcn/Badge'
import {cfImage, getAvatar} from '@/utils'
import useUploadAvatar from '@/hooks/useUploadAvatar'
import PersonSearch, {Found, foundLabel} from './PersonSearch'
import {blankPerson, liveRoles, roleOfAccount} from './roles'

/**
 * Who the event is presented as hosted by — one choice out of three:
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
export default function EventHostInput({lang, availableHost, state: {event, setEvent}}: {
    lang: Dictionary
    availableHost: Array<Profile | Group>
    state: { event: EventDraftType, setEvent: (event: EventDraftType) => void }
}) {
    const {uploadAvatar} = useUploadAvatar()
    const [notice, setNotice] = useState('')
    // Keeps the name field in place while it is momentarily empty mid-edit.
    const [naming, setNaming] = useState(false)

    const roles = event.event_roles || []
    const custom = liveRoles(roles).find(r => r.role === 'custom_host')
    const groupHost = liveRoles(roles).find(r => r.role === 'group_host')

    const self = availableHost[0]
    const groups = availableHost.slice(1)
    // A group host set by someone else is still an option for this editor.
    const foreignGroup = groupHost && !groups.some(g => String(g.id) === String(groupHost.item_id)) ? groupHost : null

    const selected: string = custom ? 'other' : groupHost ? `group:${groupHost.item_id}` : 'self'

    const withoutHosts = () => roles.filter(r => r.role !== 'custom_host' && r.role !== 'group_host')
    const setRoles = (next: EventRole[]) => setEvent({...event, event_roles: next})
    const setCustom = (patch: Partial<EventRole>) =>
        setRoles(roles.map(r => r === custom ? {...r, ...patch} : r))

    const chooseSelf = () => { setNotice(''); setRoles(withoutHosts()) }
    const chooseGroup = (g: {id: string | number, nickname?: string | null, name?: string | null, image_url?: string | null}) => {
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
                .replace('{role}', held.role === 'co_host' ? lang['Co-Host'] : held.role === 'speaker' ? lang['Speaker'] : lang['Judge']))
            return
        }
        setNotice('')
        setCustom({item_id: profile.id, item_type: profile.kind, display_name: foundLabel(profile), image_url: profile.image_url || null, email: null})
    }

    const option = (key: string, onChoose: () => void, body: React.ReactNode) =>
        <label key={key}
               className={`flex items-center gap-3 rounded-lg border px-3 py-2.5 cursor-pointer ${selected === key ? 'border-gray-800 bg-[#F8F8F8]' : 'border-gray-200'}`}>
            <input type="radio" name="event-host" className="accent-black shrink-0" checked={selected === key} onChange={onChoose}/>
            {body}
        </label>

    const face = (id: string | number | null | undefined, url: string | null | undefined, name: string, tag: string) => <>
        <img className="w-7 h-7 rounded-full object-cover shrink-0" alt=""
             src={cfImage(getAvatar(id, url), {width: 56, height: 56, fit: 'cover'})}/>
        <span className="flex-1 min-w-0 truncate text-sm font-semibold">{name}</span>
        <Badge variant="upcoming" className="shrink-0">{tag}</Badge>
    </>

    const customLinked = !!custom?.item_id
    const customNamed = !!custom && !customLinked && (naming || !!custom.display_name)

    return <div>
        <div className="text-xs text-gray-500 mb-2">{lang['Host explainer']}</div>
        <div className="flex flex-col gap-2" role="radiogroup" aria-label={lang['Host']}>
            {!!self && option('self', chooseSelf,
                face(self.id, self.image_url, (self as Profile).nickname || self.name, lang['Profile']))}

            {groups.map(g => option(`group:${g.id}`, () => chooseGroup(g),
                face(g.id, g.image_url, g.nickname || g.name, lang['Group'])))}

            {foreignGroup && option(`group:${foreignGroup.item_id}`, () => undefined,
                face(foreignGroup.item_id, foreignGroup.image_url, foreignGroup.display_name || '', lang['Group']))}

            {option('other', chooseOther,
                <span className="flex-1 min-w-0">
                    <span className="block text-sm font-semibold">{lang['Someone else']}</span>
                    <span className="block text-xs text-gray-500">{lang['Someone else hint']}</span>
                </span>)}
        </div>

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

                {!!notice && <div className="text-xs text-amber-700 mt-1.5" role="status">{notice}</div>}
            </div>}
    </div>
}
