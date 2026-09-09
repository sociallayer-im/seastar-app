import {selectLang} from '@/app/actions'
import PollDetailData from './data'
import PollDetail from './PollDetail'

export async function generateMetadata(props: {params: Promise<{grouphandle: string, pollid: string}>}) {
    const {grouphandle, pollid} = await props.params
    const {poll} = await PollDetailData({grouphandle, pollId: pollid})
    return {title: poll.title}
}

export default async function PollPage(props: {params: Promise<{grouphandle: string, pollid: string}>}) {
    const {lang} = await selectLang()
    const {grouphandle, pollid} = await props.params
    const data = await PollDetailData({grouphandle, pollId: pollid})

    return <div className="page-width min-h-[calc(100svh-48px)] py-6">
        <PollDetail lang={lang} {...data}/>
    </div>
}
