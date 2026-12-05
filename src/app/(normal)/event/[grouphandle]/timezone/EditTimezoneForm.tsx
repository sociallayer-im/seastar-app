'use client'

import {GroupDetail} from '@sola/sdk'
import useSaveGroup from '@/app/(normal)/event/[grouphandle]/useSaveGroup'
import {Dictionary} from '@/lang'
import TimezoneForm from '@/app/(normal)/event/[grouphandle]/timezone/TimezoneForm'
import {Button} from '@/components/shadcn/Button'
import {useState} from 'react'

export default function EditTimezoneForm({groupDetail, lang}: { groupDetail: GroupDetail, lang: Dictionary }) {
    const [draft, setDraft] = useState(groupDetail)
    const saveGroup = useSaveGroup(lang)

    const handleSave = async () => {
        await saveGroup(draft)
    }

    return <div className="min-h-[calc(100svh-48px)] w-full">
        <div className="page-width-md min-h-[calc(100svh-48px)] px-3 pb-12! pt-0">
            <div className="py-6 font-semibold text-center text-xl">{lang['Timezone']}</div>
            <div className="mb-4">
                {lang['Default time zone for group event, but you can still change it when creating the event. If keep it blank, the default time zone will follow the operating system.']}
            </div>

            <div>
                <TimezoneForm value={draft.timezone} onSelect={(tz) => {
                    setDraft({...draft, timezone: tz})
                }}/>
            </div>

            <div className="grid-cols-2 grid gap-3 mt-6 flex-row-item-center justify-center w-full mx-auto">
                <Button variant={'secondary'} className="w-full"
                        onClick={() => {
                            history.go(-1)
                        }}
                >{lang['Back']}</Button>
                <Button variant={'primary'} className="w-full"
                        onClick={handleSave}
                >{lang['Save']}</Button>
            </div>
        </div>
    </div>
}