import {awaitProps, AsyncProps, profileHandle} from '@/utils'
import EditProfileData, {EditProfileDataProps} from '@/app/(normal)/profile/[handle]/edit/data'
import {selectLang} from '@/app/actions'
import PaymentSettings from './PaymentSettings'

export const fetchCache = 'force-no-store'

export async function generateMetadata(props: AsyncProps<EditProfileDataProps>) {
    const profile = await EditProfileData(await awaitProps(props))
    return {
        title: `${profile.nickname || profile.name} | Payment settings | Social Layer`
    }
}

export default async function ProfilePaymentSettings(props: AsyncProps<EditProfileDataProps>) {
    // Loaded to redirect on a bad handle and to build the links back — what
    // the page shows is always the signed-in caller's own keys and balances
    // (both APIs scope to current_user), same as the withdrawals page.
    const profile = await EditProfileData(await awaitProps(props))
    const {lang} = await selectLang()

    return <PaymentSettings lang={lang} handle={profileHandle(profile)}/>
}
