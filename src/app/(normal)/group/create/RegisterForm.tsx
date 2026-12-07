'use client'

import {Dictionary} from '@/lang'
import {useEffect, useState} from 'react'
import {Input} from '@/components/shadcn/Input'
import {Button} from '@/components/shadcn/Button'
import {cfImage, clientToSignIn, getAuth, HANDLE_MAX_LENGTH} from '@/utils'
import useModal from '@/components/client/Modal/useModal'
import {createGroup} from '@sola/sdk'
import {CLIENT_MODE} from '@/app/config'
import {useToast} from '@/components/shadcn/Toast/use-toast'
import TimezonePicker from '@/components/client/TimezonePicker'
import DatePicker from '@/components/client/DatePicker'
import Dayjs from '@/libs/dayjs'
import useUploadImage from '@/hooks/useUploadImage'
import useUploadAvatar from '@/hooks/useUploadAvatar'
import {useRouter} from 'next/navigation'
import HandleInput, {HandleStatus} from '@/components/client/HandleInput'

/**
 * Creating a group, on one screen: what it is called, its address (fixed once
 * created), its timezone, and — optionally — its pop-up city details.
 *
 * The pop-up city part stays here on purpose, but says what it is: filling in
 * a city and dates asks for a place among the homepage's pop-up cities, which
 * a platform admin reviews (the answer arrives as a notification and an
 * email). Every field here other than the address can be changed later in
 * the group's settings, and the screen says where.
 */
export default function RegisterForm(props: { lang: Dictionary }) {
    const {lang} = props
    const router = useRouter()
    const {showLoading, closeModal} = useModal()
    const {toast} = useToast()
    const {uploadImage} = useUploadImage()
    const {uploadAvatar} = useUploadAvatar()
    const [avatar, setAvatar] = useState<string | null>(null)

    const [nickname, setNickname] = useState('')
    const [handle, setHandle] = useState('')
    const [handleEdited, setHandleEdited] = useState(false)
    const [handleStatus, setHandleStatus] = useState<HandleStatus>('empty')
    const [timezone, setTimezone] = useState('UTC')
    useEffect(() => setTimezone(Dayjs.tz.guess() || 'UTC'), [])

    const [location, setLocation] = useState('')
    const [startDate, setStartDate] = useState<string | null>(null)
    const [endDate, setEndDate] = useState<string | null>(null)
    const [cover, setCover] = useState<string | null>(null)
    const [error, setError] = useState('')

    // The address follows the name until it is edited by hand: "Maker City
    // 深圳" suggests maker-city. A name with no Latin letters suggests nothing.
    const onNickname = (value: string) => {
        setNickname(value)
        if (!handleEdited) setHandle(suggestHandle(value))
    }

    const popupStarted = !!(location.trim() || startDate || endDate || cover)

    const popupError = (): string => {
        if (!popupStarted) return ''
        if (!location.trim()) return lang['Please input the city name']
        if (!startDate || !endDate) return lang['Please pick the start and end dates']
        if (startDate > endDate) return lang['The start time should be before the end time']
        return ''
    }

    const submit = async () => {
        if (handleStatus !== 'available' && handleStatus !== 'error') return
        const pErr = popupError()
        if (pErr) {
            setError(pErr)
            return
        }
        const authToken = getAuth()
        if (!authToken) {
            clientToSignIn()
            return
        }
        setError('')
        const loading = showLoading()
        try {
            const group = await createGroup({
                params: {
                    groupName: handle,
                    authToken,
                    fields: {
                        nickname: nickname.trim() || null,
                        image_url: avatar,
                        timezone,
                        ...(popupStarted ? {
                            location: location.trim(),
                            start_date: startDate!.replace(/\//g, '-'),
                            end_date: endDate!.replace(/\//g, '-'),
                            featured_image_url: cover,
                        } : {})
                    }
                },
                clientMode: CLIENT_MODE
            })
            toast({
                title: group.popup_city_status === 'pending'
                    ? lang['Group created; pop-up city request sent']
                    : lang['Group created'],
                variant: 'success'
            })
            router.push(`/group/${group.name}`)
        } catch (e: unknown) {
            setError(e instanceof Error ? e.message : lang['Create failed'])
        } finally {
            closeModal(loading)
        }
    }

    const canSubmit = (handleStatus === 'available' || handleStatus === 'error')

    return <div className="flex flex-col gap-6">
        <section className="flex flex-col gap-4">
            <Field label={lang['Avatar']} hint={lang['Group avatar hint']}>
                <div className="flex items-center gap-4">
                    <img className="w-20 h-20 rounded-full object-cover bg-secondary"
                         src={avatar ? cfImage(avatar, {width: 160, height: 160, fit: 'cover'}) : '/images/upload_default.png'}
                         alt=""/>
                    <Button size="sm" variant="secondary"
                            onClick={() => getAuth() ? uploadAvatar({onUploaded: setAvatar}) : clientToSignIn()}>
                        {avatar ? lang['Change avatar'] : lang['Upload Avatar']}
                    </Button>
                </div>
            </Field>

            <Field label={lang['Group name']} hint={lang['Group name hint']}>
                <Input className="w-full" autoFocus value={nickname} maxLength={30}
                       placeholder={lang['e.g. Maker City Shenzhen']}
                       endAdornment={<span className="text-xs text-gray-400">{nickname.length}/30</span>}
                       onChange={e => onNickname(e.target.value)}/>
            </Field>

            <Field label={lang['Group address']} hint={lang['Group address hint']}>
                <HandleInput kind="group" lang={lang} value={handle}
                             onChange={v => { setHandle(v); setHandleEdited(true) }}
                             onStatusChange={setHandleStatus}
                             onEnter={submit}/>
            </Field>

            <Field label={lang['Timezone']} hint={lang['Group timezone hint']}>
                <TimezonePicker className="w-full" value={timezone} onChange={setTimezone}>
                    <Input readOnly className="w-full" inputSize="md" value={timezone}
                           endAdornment={<i className="uil-angle-down text-lg"/>}/>
                </TimezonePicker>
            </Field>
        </section>

        <section className="rounded-xl border border-gray-200 p-4 flex flex-col gap-4">
            <div>
                <div className="font-semibold text-lg">{lang['Pop-up city (optional)']}</div>
                <p className="text-sm text-gray-600 mt-1">{lang['Pop-up city explainer']}</p>
                <p className="text-xs text-gray-500 mt-1">{lang['Pop-up city where to change']}</p>
            </div>

            <Field label={lang['City Name']}>
                <Input className="w-full" inputSize="md" value={location}
                       placeholder={lang['e.g. Shenzhen']}
                       onChange={e => setLocation(e.target.value)}/>
            </Field>

            <Field label={lang['Dates']} hint={lang['Pop-up city dates hint']}>
                <div className="flex-row-item-center">
                    <DatePicker initDate={startDate || Dayjs().format('YYYY/MM/DD')} className="flex-1"
                                onChange={setStartDate}>
                        <Input placeholder={lang['Start date']} inputSize="md" className="w-full" readOnly
                               startAdornment={<i className="uil-calendar-alt"/>} value={startDate || ''}/>
                    </DatePicker>
                    <div className="mx-3 text-gray-500">–</div>
                    <DatePicker initDate={endDate || startDate || Dayjs().format('YYYY/MM/DD')} className="flex-1"
                                onChange={setEndDate}>
                        <Input placeholder={lang['End date']} inputSize="md" className="w-full" readOnly
                               startAdornment={<i className="uil-calendar-alt"/>} value={endDate || ''}/>
                    </DatePicker>
                </div>
            </Field>

            <Field label={lang['Cover image']} hint={lang['Pop-up city cover hint']}>
                <div onClick={() => uploadImage().then(url => url && setCover(url))}
                     className="cursor-pointer bg-secondary rounded-lg h-[120px] flex flex-col justify-center items-center overflow-hidden">
                    {cover
                        ? <img className="h-full w-full object-cover" src={cfImage(cover, {width: 600, format: 'auto'})} alt=""/>
                        : <span className="text-sm text-gray-500"><i className="uil-image-upload text-xl mr-1"/>{lang['Upload']}</span>}
                </div>
            </Field>
        </section>

        <div>
            <Button variant="primary" className="w-full" disabled={!canSubmit} onClick={submit}>
                {lang['Create Group']}
            </Button>
            <p className="text-xs text-gray-500 mt-2 text-center">{lang['Group address is permanent']}</p>
            {!!error && <div className="text-red-500 text-sm mt-2">{error}</div>}
        </div>
    </div>
}

function Field({label, hint, children}: {label: string, hint?: string, children: React.ReactNode}) {
    return <div>
        <div className="font-semibold mb-1.5">{label}</div>
        {children}
        {!!hint && <div className="text-xs text-gray-500 mt-1.5">{hint}</div>}
    </div>
}

function suggestHandle(name: string): string {
    return name.toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, HANDLE_MAX_LENGTH)
        .replace(/-+$/, '')
}
