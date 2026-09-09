import {redirect} from 'next/navigation'
import {selectLang} from '@/app/actions'
import PollDetailData from '../data'
import PollForm from '../../PollForm'

export default async function EditPollPage(props: {params: Promise<{grouphandle: string, pollid: string}>}) {
    const {lang} = await selectLang()
    const {grouphandle, pollid} = await props.params
    const {groupDetail, poll} = await PollDetailData({grouphandle, pollId: pollid})
    // The server refuses anyway; this just avoids showing a form that cannot save.
    if (!poll.can_edit) redirect(`/event/${grouphandle}/poll/${pollid}`)

    return <div className="page-width min-h-[calc(100svh-48px)] py-6">
        <PollForm lang={lang} group={groupDetail} poll={poll}/>
    </div>
}
