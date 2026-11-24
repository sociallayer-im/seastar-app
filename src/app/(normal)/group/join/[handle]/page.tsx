import {notFound, redirect} from 'next/navigation'

export default async function LegacyGroupInvitePage({searchParams}: {
    searchParams: Promise<{invite?: string}>
}) {
    const {invite} = await searchParams
    if (typeof invite !== 'string' || !/^[a-z0-9]+$/i.test(invite)) notFound()
    redirect(`/invite/${encodeURIComponent(invite)}`)
}
