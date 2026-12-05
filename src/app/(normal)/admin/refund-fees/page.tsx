import {redirect} from 'next/navigation'
import {getRefundFeeGroups} from '@sola/sdk'
import {getCurrProfile, getServerSideAuth, selectLang} from '@/app/actions'
import {CLIENT_MODE} from '@/app/config'
import {isPlatformAdmin, pickSearchParam} from '@/utils'
import AdminRefundFees from './AdminRefundFees'

export const fetchCache = 'force-no-store'

/**
 * Per-group rule for who bears the service fee when a WeChat Pay order is
 * refunded (soon Group#wechat_refund_fee_mode). Platform admins only: the
 * rule decides what the platform is paid, so a group cannot set its own.
 */
export default async function AdminRefundFeesPage(props: {searchParams?: Promise<{ q?: string | string[], page?: string | string[] }>}) {
    const searchParams = await props.searchParams
    const {lang} = await selectLang()
    const q = pickSearchParam(searchParams?.q) || ''
    const page = Number(pickSearchParam(searchParams?.page)) || 1

    const authToken = await getServerSideAuth()
    const currProfile = await getCurrProfile()
    // A courtesy gate only — the API answers 403 to a non-admin regardless.
    if (!authToken || !isPlatformAdmin(currProfile)) redirect('/404')

    const res = await getRefundFeeGroups({params: {authToken, q: q || undefined, page, limit: 50}, clientMode: CLIENT_MODE})

    return <div className="page-width min-h-[calc(100svh-48px)] py-6">
        <AdminRefundFees lang={lang} groups={res.data} q={q} page={res.meta.page} totalPages={res.meta.total_pages}/>
    </div>
}
