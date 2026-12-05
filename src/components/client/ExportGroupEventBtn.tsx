'use client'

import { Dictionary } from "@/lang"
import ExportCsvBtn from "@/components/client/ExportCsvBtn"

export default function ExportGroupEventBtn(props: { lang: Dictionary , groupId: string}) {
    return <ExportCsvBtn {...props} title="Export Event Data" resource="event" filePrefix="event_data" widthClass="w-[320px]" />
}
