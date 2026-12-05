'use client'

import {useState} from 'react'
import {useRouter} from 'next/navigation'
import {Dictionary} from '@/lang'
import {CODE_LENGTH} from '@/app/config'
import {Button} from '@/components/shadcn/Button'
import {Input} from '@/components/shadcn/Input'

/** The "enter the code we sent" step shared by the email/phone sign-in and bind flows. */
export default function CodeForm({lang, title, target, backHref, onConfirm, onResend}: {
    lang: Dictionary,
    title: string,
    target: string,
    backHref: string,
    onConfirm: (code: string) => void,
    onResend: () => void
}) {
    const router = useRouter()
    const [code, setCode] = useState('')
    const confirm = () => onConfirm(code.trim())

    return <div className="max-w-[400px] w-full px-4 mx-auto">
        <div className="text-xl font-semibold mb-2">{title}</div>
        <div className="text-sm text-gray-500 mb-4">
            {lang['Enter the code we sent to']} <span className="font-medium">{target}</span>
        </div>

        <Input
            variant="textCenter"
            className="w-full shadow-xs tracking-[0.3em] mb-4"
            inputMode="numeric"
            autoComplete="one-time-code"
            autoFocus
            maxLength={CODE_LENGTH}
            value={code}
            onChange={e => setCode(e.target.value)}
            onKeyDown={e => {
                if (e.key === 'Enter' && code.trim().length >= CODE_LENGTH) confirm()
            }}/>

        <Button variant="special" className="w-full" onClick={confirm} disabled={code.trim().length < CODE_LENGTH}>
            {lang['Confirm']}
        </Button>
        <div className="flex flex-row justify-between mt-3">
            <Button variant="ghost" onClick={() => {
                router.push(backHref)
            }}>{lang['Back']}</Button>
            <Button variant="ghost" onClick={onResend}>{lang['Resend Code']}</Button>
        </div>
    </div>
}
