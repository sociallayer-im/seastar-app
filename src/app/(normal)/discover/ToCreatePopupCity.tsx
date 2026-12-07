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

    return (
        <div
            style={{background: 'url(/images/popup_city_bg.jpg)', backgroundSize: 'cover', backgroundPosition: 'center'}}
            className="w-full rounded-lg mb-6 px-5 py-4 sm:px-6 sm:py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-6"
        >
            <div className="min-w-0">
                <div className="font-semibold text-base sm:text-lg text-foreground">
                    {lang['Want to create your own Group?']}
                </div>
                <div className="text-xs sm:text-sm text-foreground/80 mt-0.5">
                    {lang['Start now and let more people freely organize and participate in your exciting events!']}
                </div>
            </div>
            <Button
                onClick={handleToCreateGroup}
                variant='ghost'
                className="shrink-0 self-start sm:self-center bg-white/95 hover:bg-white text-sm font-semibold shadow-xs"
            >
                {lang['Create Now']}
            </Button>
        </div>
    )
}