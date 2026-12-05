import {awaitProps, AsyncProps} from '@/utils'
import {selectLang} from "@/app/actions"
import EditTimezoneForm from '@/app/(normal)/event/[grouphandle]/timezone/EditTimezoneForm'
import GroupEventSettingData, {GroupEventSettingDataProps} from '@/app/(normal)/event/[grouphandle]/setting/data'

export default async function GroupTracksPage(props: AsyncProps<GroupEventSettingDataProps>) {
    const {lang} = await selectLang()
    const {groupDetail} = await GroupEventSettingData(await awaitProps(props))

    return <EditTimezoneForm groupDetail={groupDetail} lang={lang}/>
}