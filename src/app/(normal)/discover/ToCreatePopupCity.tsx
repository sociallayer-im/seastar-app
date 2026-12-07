'use client'

import {Button} from '@/components/shadcn/Button'
import {Dictionary} from '@/lang'
import {clientToSignIn, getAuth} from '@/utils'
import {useRouter} from 'next/navigation'

export default function ToCreatePopupCity({lang}: { lang: Dictionary }) {
    const router = useRouter()

    const handleToCreateGroup = () => {
        const auth = getAuth()
        if (!auth) {
            clientToSignIn()
            return
        }

        router.push('/group/create')
    }

    // A slim bar rather than the 230px block it was, so the pop-up cities
    // below it are on the first screen.
    return <div style={{background: 'url(/images/popup_city_bg.jpg)', backgroundSize: 'cover', backgroundPosition: 'center'}}
                className="w-full rounded-lg mb-6 px-4 py-3 sm:px-6 flex flex-row items-center justify-between gap-3">
        <div className="min-w-0">
            <div className="font-semibold sm:text-lg text-sm">{lang['Want to create your own Group?']}</div>
            <div className="hidden sm:block text-sm text-gray-700">{lang['Start now and let more people freely organize and participate in your exciting events!']}</div>
        </div>
        <Button onClick={handleToCreateGroup}
                variant='ghost'
                size='sm'
                className="shrink-0 bg-[#EFFFF9] text-sm">
            {lang['Create Now']}
        </Button>
    </div>
}
