'use client'

import { Dictionary } from "@/lang"
import { Button } from "@/components/shadcn/Button"
import useModal from "@/components/client/Modal/useModal"
import DatePicker from "@/components/client/DatePicker"
import dayjs from "@/libs/dayjs"
import { useState } from "react"
import { Input } from "@/components/shadcn/Input"

// Shared by ExportGroupEventBtn and ExportEventParticipantBtn: a button that
// opens a date-range picker and downloads the group's CSV for that range.
interface ExportCsvProps {
    lang: Dictionary
    groupId: string
    title: 'Export Event Data' | 'Export Event Participant Data'
    // API path segment: /api/<resource>/csv
    resource: string
    filePrefix: string
    widthClass: string
}

export default function ExportCsvBtn(props: ExportCsvProps) {
    const { lang, title } = props
    
    const { openModal } = useModal()
    
    const handleShowExportModal = () => {
        openModal({
            content: (close) => <ExportModal {...props} close={close!} />
        })
    }
    
    return <Button variant="secondary" className="w-full sm:w-auto" onClick={handleShowExportModal}>
    <div className="flex-row-item-center w-full justify-between">
        <div>{lang[title]}</div>
        <i className="uil-cloud-download text-2xl ml-2" />
    </div>
</Button>
}

function ExportModal(props: ExportCsvProps & { close: () => void }) {
    const { lang, groupId, title, resource, filePrefix, widthClass } = props
    const now = dayjs()
    const [startDate, setStartDate] = useState<string>(now.subtract(1, 'week').format('YYYY/MM/DD'))
    const [endDate, setEndDate] = useState<string>(now.format('YYYY/MM/DD'))
    const [error, setError] = useState<string | null>(null)

    const handleExport = () => {
        if (startDate > endDate) {
            setError('Start date must be before end date')
            return
        }
        setError(null)
    
        const url = `${process.env.NEXT_PUBLIC_API_URL}/api/${resource}/csv?group_id=${groupId}&start_date=${startDate}&end_date=${endDate}`
        const a = document.createElement('a')
        a.href = url
        a.download = `${filePrefix}_${startDate}_${endDate}.csv`
        a.click()
    }

    return <div className={`p-4 bg-white rounded-lg shadow-sm ${widthClass}`}>
        <div className="text-lg font-bold"  >{lang[title]}</div>
        <div className="flex flex-col gap-2 my-3">
            <div className="flex flex-row gap-2 items-center">
                <DatePicker initDate={startDate} onChange={setStartDate}>
                    <Input type="text"
                           inputSize="md"
                           placeholder={'Set Date'}
                           className="w-full"
                           readOnly
                           value={startDate}
                           startAdornment={<i className="uil-calender text-lg"/>}/>
                </DatePicker>

                <i className="uil-arrow-right text-2xl my-2" />
                <DatePicker initDate={endDate} onChange={setEndDate}>
                    <Input type="text"
                           inputSize="md"
                           placeholder={'Set Date'}
                           className="w-full"
                           readOnly
                           value={endDate}
                           startAdornment={<i className="uil-calender text-lg"/>}/>
                </DatePicker>
            </div>
        </div>
        {error && <div className="text-red-500 text-sm my-2">{error}</div>}
        <Button onClick={handleExport} className="w-full">{lang['Export']}</Button>
    </div>
}