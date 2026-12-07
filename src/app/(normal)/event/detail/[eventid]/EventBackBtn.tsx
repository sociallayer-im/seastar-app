'use client'

import { ArrowLeft } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { hasInAppEventNavigation } from '@/utils/eventListScroll'

interface EventBackBtnProps {
    groupHandle: string
    label?: string
}

export default function EventBackBtn({ groupHandle, label = 'Back' }: EventBackBtnProps) {
    const router = useRouter()

    const handleBack = () => {
        if (hasInAppEventNavigation()) {
            router.back()
        } else {
            router.push(`/event/${groupHandle}`)
        }
    }

    return (
        <button
            type="button"
            onClick={handleBack}
            className="cursor-pointer inline-flex items-center gap-1 h-8 px-2.5 rounded-lg bg-gray-100 hover:bg-gray-200 text-sm font-semibold text-gray-800 transition-colors shrink-0"
        >
            <ArrowLeft size={16} aria-hidden="true" />
            <span>{label}</span>
        </button>
    )
}
