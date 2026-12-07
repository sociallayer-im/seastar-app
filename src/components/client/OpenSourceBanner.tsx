'use client'

import {useState} from 'react'
import {ArrowUpRight, X} from 'lucide-react'
import type {Dictionary} from '@/lang'

export const OSS_BANNER_DISMISSED_COOKIE = 'sola_oss_banner_dismissed'
const DISMISS_MAX_AGE_SECONDS = 60 * 60 * 24 * 30 // 30 days
const GITHUB_REPO_URL = 'https://github.com/sociallayer-im/seastar-app'
const GITHUB_ISSUES_URL = `${GITHUB_REPO_URL}/issues`

export default function OpenSourceBanner({lang}: {lang: Dictionary}) {
    const [dismissed, setDismissed] = useState(false)

    if (dismissed) return null

    const handleDismiss = () => {
        document.cookie = `${OSS_BANNER_DISMISSED_COOKIE}=1; path=/; max-age=${DISMISS_MAX_AGE_SECONDS}; SameSite=Lax`
        setDismissed(true)
    }

    return (
        <div className="w-full bg-gray-50 border-b border-gray-200/80 text-xs text-gray-700">
            <div className="page-width py-2 flex items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 min-w-0">
                    <i className="media-github text-base text-foreground shrink-0" aria-hidden="true" />
                    <span className="font-medium text-foreground">
                        {lang['Open source banner title']}:
                    </span>
                    <span className="text-gray-600 hidden sm:inline">
                        {lang['Open source banner desc']}
                    </span>
                    <div className="flex items-center gap-2.5">
                        <a
                            href={GITHUB_ISSUES_URL}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="font-medium text-foreground underline underline-offset-2 hover:opacity-80 whitespace-nowrap"
                        >
                            {lang['Report an issue']}
                        </a>
                        <span className="text-gray-300" aria-hidden="true">·</span>
                        <a
                            href={GITHUB_REPO_URL}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-0.5 font-medium text-foreground underline underline-offset-2 hover:opacity-80 whitespace-nowrap"
                        >
                            <span>{lang['Contribute on GitHub']}</span>
                            <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
                        </a>
                    </div>
                </div>

                <button
                    type="button"
                    onClick={handleDismiss}
                    aria-label="Dismiss banner"
                    className="p-1 -mr-1 rounded-sm text-gray-500 hover:text-foreground hover:bg-gray-200/60 transition-colors shrink-0 cursor-pointer"
                >
                    <X className="w-3.5 h-3.5" />
                </button>
            </div>
        </div>
    )
}
