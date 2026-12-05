'use client'

import { Dictionary } from "@/lang"
import ExportCsvBtn from "@/components/client/ExportCsvBtn"

export default function ExportEventParticipantBtn(props: { lang: Dictionary , groupId: string}) {
    return <ExportCsvBtn {...props} title="Export Event Participant Data" resource="participant" filePrefix="event_participant_data" widthClass="w-[340px]" />
}
