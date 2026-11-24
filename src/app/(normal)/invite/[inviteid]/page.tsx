import {awaitProps, AsyncProps} from '@/utils'
import InvitePageData, { InvitePageDataProps } from '@/app/(normal)/invite/[inviteid]/data'
import { selectLang } from '@/app/actions'
import DialogInviteDetail from '@/components/client/DialogInviteDetail'

export default async function InvitePage(props: AsyncProps<InvitePageDataProps>) {
    const {
        inviteDetail,
        code,
    } = await InvitePageData(await awaitProps(props))
    const { lang, type } = await selectLang()
    const zh = type.startsWith('zh')

    return <div className="w-full min-h-[calc(100svh-48px)]">
        <div className="flex flex-row justify-center items-center min-h-[calc(100svh-48px)]">
            {inviteDetail ? <DialogInviteDetail inviteDetail={inviteDetail} lang={lang} code={code} /> :
                <div className="mx-4 max-w-md space-y-3 rounded-lg border p-5">
                    <h1 className="font-semibold">{zh ? '此邀请无法打开' : 'This invitation is unavailable'}</h1>
                    <p className="text-sm">{zh ? '请确认使用收到邀请的邮箱登录。如仍无法打开，请联系群组管理员。' : 'Sign in with the email address that received the invitation. If it still does not open, contact the group administrator.'}</p>
                </div>}

        </div>
    </div>
}