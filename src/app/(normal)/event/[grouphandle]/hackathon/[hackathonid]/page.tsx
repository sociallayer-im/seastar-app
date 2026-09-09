import {selectLang} from '@/app/actions'
import HackathonDetailData from './data'
import HackathonDetail from './HackathonDetail'

export async function generateMetadata(props: {params: Promise<{grouphandle: string, hackathonid: string}>}) {
    const {grouphandle, hackathonid} = await props.params
    const {hackathon} = await HackathonDetailData({grouphandle, hackathonId: hackathonid})
    return {title: hackathon.title}
}

export default async function HackathonPage(props: {params: Promise<{grouphandle: string, hackathonid: string}>}) {
    const {lang} = await selectLang()
    const {grouphandle, hackathonid} = await props.params
    const data = await HackathonDetailData({grouphandle, hackathonId: hackathonid})

    return <div className="page-width min-h-[calc(100svh-48px)] py-6">
        <HackathonDetail lang={lang} {...data}/>
    </div>
}
