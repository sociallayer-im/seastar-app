import {Dictionary} from '@/lang'
import {ArrowUpRight} from 'lucide-react'

const GITHUB_REPO_URL = 'https://github.com/sociallayer-im/seastar-app'
const GITHUB_ISSUES_URL = `${GITHUB_REPO_URL}/issues`

export default function OpenSourceBanner({lang}: {lang: Dictionary}) {
    return (
        <div className="mt-10 rounded-lg border border-gray-200 bg-gray-50/80 px-5 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="flex items-start sm:items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-full bg-white border border-gray-200 flex items-center justify-center shrink-0">
                    <i className="media-github text-xl text-foreground" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                    <div className="font-semibold text-sm sm:text-base text-foreground">
                        {lang['Open source banner title']}
                    </div>
                    <div className="text-xs sm:text-sm text-gray-600 mt-0.5">
                        {lang['Open source banner desc']}
                    </div>
                </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
                <a
                    href={GITHUB_ISSUES_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-md border border-gray-300 bg-white px-3 py-1.5 text-xs sm:text-sm font-medium text-foreground hover:bg-gray-100 transition-colors whitespace-nowrap"
                >
                    <span>{lang['Report an issue']}</span>
                </a>
                <a
                    href={GITHUB_REPO_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-md bg-foreground px-3 py-1.5 text-xs sm:text-sm font-medium text-background hover:opacity-90 transition-opacity whitespace-nowrap"
                >
                    <span>{lang['Contribute on GitHub']}</span>
                    <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                </a>
            </div>
        </div>
    )
}
