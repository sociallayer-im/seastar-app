'use client'

import {useState} from 'react'
import Img from '@/components/Img'
import {cfImage} from '@/utils'

export default function ProjectCover({src, alt, variant = 'detail'}: {
    src: string
    alt: string
    variant?: 'card' | 'detail'
}) {
    const [isLandscape, setIsLandscape] = useState(false)

    const isCard = variant === 'card'
    const sizing = isCard ? 'h-full' : 'h-auto max-h-[420px]'

    return <div className={isCard ? 'aspect-[2/1] w-full shrink-0 overflow-hidden' : 'border-t border-gray-100'}>
        <Img src={cfImage(src, {width: isCard ? 800 : 1200})} alt={alt} priority={!isCard}
            onLoad={({currentTarget}) => setIsLandscape(currentTarget.naturalWidth > currentTarget.naturalHeight)}
            className={isLandscape
                ? `block ${sizing} w-full object-cover`
                : `mx-auto block ${sizing} w-auto max-w-full object-contain`}/>
    </div>
}
