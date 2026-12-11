'use client'

import {useState} from 'react'
import {EventDraftType, EventRole, EventRoleType} from '@sola/sdk'
import {Dictionary, fill} from '@/lang'
import {Input} from '@/components/shadcn/Input'
import {cfImage, getAvatar} from '@/utils'
import useUploadAvatar from '@/hooks/useUploadAvatar'
import PersonSearch, {Found, foundLabel} from './PersonSearch'
import {blankPerson, emailPerson, liveRoles, needsName, PEOPLE_ROLES, roleOfAccount} from './roles'

/**
 * The people of an event — co-hosts, speakers and (for a hackathon) judges —
 * as one list: find someone, they become a row, the row says which role they
 * hold and the role can be changed there.
 *
 * An entry is a Sola account, a Sola group (an organisation co-hosting, say —
 * listed, but a group holds no edit rights), or just a name. A name on its own is how
 * a guest who has not signed up is introduced on the event page: name, photo,
 * nothing else. Nobody is notified of being added either way, so the screen
 * says "add", and spells out what each role is allowed to do — a co-host runs
 * the event, a speaker edits it but not its tickets or people, a judge is
 * only listed.
 */
export default function EventPeopleInput({lang, state: {event, setEvent}, allowJudge}: {
    lang: Dictionary
    state: { event: EventDraftType, setEvent: (event: EventDraftType) => void }
    /** Judges are a hackathon thing; offered only where the group runs them. */
    allowJudge?: boolean
}) {
    const {uploadAvatar} = useUploadAvatar()
    const [addAs, setAddAs] = useState<EventRoleType>('co_host')
    const [notice, setNotice] = useState('')

    const roles = event.event_roles || []
    const rows = roles.map((role, index) => ({role, index}))
        .filter(({role}) => PEOPLE_ROLES.includes(role.role) && !role._destroy)
    const offered = PEOPLE_ROLES.filter(r => r !== 'judge' || allowJudge || rows.some(({role}) => role.role === 'judge'))

    const roleName = (r: EventRoleType) =>
        r === 'co_host' ? lang['Co-Host'] : r === 'speaker' ? lang['Speaker'] : r === 'judge' ? lang['Judge'] : lang['Host']

    const setRoles = (next: EventRole[]) => setEvent({...event, event_roles: next})
    const change = (index: number, patch: Partial<EventRole>) =>
        setRoles(roles.map((r, i) => i === index ? {...r, ...patch} : r))
    const remove = (index: number) => setRoles(roles.filter((_, i) => i !== index))

    const addAccount = (profile: Found) => {
        const held = roleOfAccount(roles, profile.kind, profile.id)
        if (held) {
            setNotice(fill(lang['{name} is already on this event as {role}'], {name: foundLabel(profile), role: roleName(held.role)}))
            return
        }
        setNotice('')
        setRoles([...roles, {
            role: addAs, item_id: profile.id, item_type: profile.kind,
            display_name: foundLabel(profile), image_url: profile.image_url || null, email: null
        }])
    }

    const addName = (name: string) => {
        setNotice('')
        setRoles([...roles, blankPerson(addAs, name)])
    }

    // An email with no account: kept as the email (never shown on the event),
    // and the organizer types the name the event page shows.
    const addEmail = (email: string) => {
        const address = email.trim().toLowerCase()
        if (liveRoles(roles).some(r => !r.item_id && r.email?.trim().toLowerCase() === address)) {
            setNotice(fill(lang['{email} is already on this event'], {email}))
            return
        }
        setNotice('')
        setRoles([...roles, emailPerson(addAs, email.trim())])
    }

    const roleSelect = (value: EventRoleType, onChange: (role: EventRoleType) => void, label: string) =>
        <select aria-label={label} value={value}
                className="h-9 rounded-lg bg-[#F8F8F8] px-2 text-sm font-semibold cursor-pointer outline-none shrink-0"
                onChange={e => onChange(e.target.value as EventRoleType)}>
            {offered.map(r => <option key={r} value={r}>{roleName(r)}</option>)}
        </select>

    return <div>
        {rows.length > 0 &&
            <div className="flex flex-col gap-2 mb-3">
                {rows.map(({role, index}) => {
                    const linked = !!role.item_id
                    return <div key={index} className="rounded-lg border border-gray-200 p-3" data-testid="event-person">
                        <div className="flex items-center gap-3">
                            <div className="relative w-10 h-10 shrink-0">
                                <img className="w-10 h-10 rounded-full object-cover" alt=""
                                     src={cfImage(getAvatar(role.item_id, role.image_url), {width: 80, height: 80, fit: 'cover'})}/>
                                {!linked &&
                                    <button type="button" aria-label={lang['Change avatar']}
                                            onClick={() => uploadAvatar({onUploaded: url => change(index, {image_url: url})})}
                                            className="cursor-pointer absolute -bottom-1 -right-1 bg-background rounded-full w-5 h-5 shadow flex items-center justify-center">
                                        <i className="uil-camera text-xs"/>
                                    </button>}
                            </div>
                            <div className="flex-1 min-w-0">
                                <div className="font-semibold text-sm truncate">{role.display_name || lang['Unnamed']}</div>
                                <div className="text-xs text-gray-500 truncate">
                                    {!linked
                                        ? (role.email?.trim() ? fill(lang['Invited by email {email} · no account yet'], {email: role.email.trim()}) : lang['No account · shown as an introduction only'])
                                        : role.item_type === 'Group' ? lang['Sola group · listed only'] : lang['Sola account']}
                                </div>
                            </div>
                            {roleSelect(role.role, r => change(index, {role: r}), lang['Role'])}
                            <button type="button" aria-label={lang['Remove']} onClick={() => remove(index)}
                                    className="cursor-pointer shrink-0 w-8 h-8 rounded-full hover:bg-gray-100 flex items-center justify-center">
                                <i className="uil-times text-lg text-gray-500"/>
                            </button>
                        </div>

                        {!linked &&
                            <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2">
                                <Input inputSize="md" className="w-full" value={role.display_name || ''}
                                       aria-label={lang['Name']} placeholder={lang['Name']}
                                       autoFocus={needsName(role)}
                                       onChange={e => change(index, {display_name: e.target.value})}/>
                                {role.role !== 'judge' &&
                                    <Input inputSize="md" className="w-full" type="email" value={role.email || ''}
                                           aria-label={lang['Email (optional)']} placeholder={lang['Email (optional)']}
                                           onChange={e => change(index, {email: e.target.value})}/>}
                                {needsName(role)
                                    ? <div className="err-msg text-xs text-red-500 sm:col-span-2">{lang['Name this person: the event shows the name, not the email']}</div>
                                    : role.role !== 'judge' &&
                                        <div className="text-xs text-gray-500 sm:col-span-2">{lang['Person email hint']}</div>}
                            </div>}
                    </div>
                })}
            </div>}

        <div className="flex items-center gap-2">
            <div className="flex-1 min-w-0">
                <PersonSearch lang={lang} onPickAccount={addAccount} onPickName={addName} onPickEmail={addEmail}/>
            </div>
            <span className="text-xs text-gray-500 shrink-0 hidden sm:inline">{lang['as']}</span>
            {roleSelect(addAs, setAddAs, lang['Add as'])}
        </div>
        {!!notice && <div className="text-xs text-amber-700 mt-1.5" role="status">{notice}</div>}

        <ul className="text-xs text-gray-500 mt-3 flex flex-col gap-1">
            <li><b className="text-gray-700">{lang['Co-Host']}</b> — {lang['Role co_host can']}</li>
            <li><b className="text-gray-700">{lang['Speaker']}</b> — {lang['Role speaker can']}</li>
            {offered.includes('judge') &&
                <li><b className="text-gray-700">{lang['Judge']}</b> — {lang['Role judge can']}</li>}
            <li>{lang['Groups are listed only']}</li>
            <li>{lang['People are not notified']}</li>
        </ul>
    </div>
}
