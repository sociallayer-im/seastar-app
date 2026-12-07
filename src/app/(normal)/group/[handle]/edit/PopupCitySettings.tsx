'use client'

import {Dictionary} from '@/lang'
import {GroupDetail} from '@sola/sdk'
import {Input} from '@/components/shadcn/Input'
import DatePicker from '@/components/client/DatePicker'
import Dayjs from '@/libs/dayjs'
import useUploadImage from '@/hooks/useUploadImage'
import {cfImage} from '@/utils'

const STATUS_STYLE: Record<string, string> = {
    pending: 'bg-amber-50 text-amber-800 border-amber-200',
    approved: 'bg-[#EFFFF9] text-[#1F8A62] border-[#BDEFD9]',
    rejected: 'bg-red-50 text-red-700 border-red-200',
    none: 'bg-gray-50 text-gray-600 border-gray-200',
}

/**
 * The group's pop-up city details — the same city, dates and cover the create
 * screen asks — and where its homepage request stands. Saving changed details
 * for a group that is not on the homepage yet asks again (soon
 * PopupCityApplication); the line at the top says so.
 */
export default function PopupCitySettings({group, onChange, lang}: {
    group: GroupDetail
    onChange: (patch: Partial<GroupDetail>) => void
    lang: Dictionary
}) {
    const {uploadImage} = useUploadImage()
    const status = group.popup_city_status || 'none'
    const toDate = (value?: string | null) => value ? value.slice(0, 10).replace(/-/g, '/') : ''

    return <div className="rounded-xl border border-gray-200 p-4 mb-4">
        <div className="font-semibold text-lg">{lang['Pop-up city']}</div>
        <div className={`mt-2 mb-3 rounded-md border px-3 py-2 text-sm ${STATUS_STYLE[status]}`}>
            {lang[`Pop-up city status ${status}` as 'Pop-up city status none']}
        </div>
        <p className="text-xs text-gray-500 mb-3">{lang['Pop-up city settings hint']}</p>

        <div className="font-semibold pb-2">{lang['City Name']}</div>
        <Input value={group.location || ''} placeholder={lang['e.g. Shenzhen']} className="w-full mb-4"
               onChange={e => onChange({location: e.target.value})}/>

        <div className="font-semibold pb-2">{lang['Dates']}</div>
        <div className="flex-row-item-center mb-4">
            <DatePicker initDate={toDate(group.start_date) || Dayjs().format('YYYY/MM/DD')} className="flex-1"
                        onChange={d => onChange({start_date: d.replace(/\//g, '-')})}>
                <Input readOnly inputSize="md" className="w-full" placeholder={lang['Start date']}
                       startAdornment={<i className="uil-calendar-alt"/>} value={toDate(group.start_date)}/>
            </DatePicker>
            <div className="mx-3 text-gray-500">–</div>
            <DatePicker initDate={toDate(group.end_date) || toDate(group.start_date) || Dayjs().format('YYYY/MM/DD')}
                        className="flex-1"
                        onChange={d => onChange({end_date: d.replace(/\//g, '-')})}>
                <Input readOnly inputSize="md" className="w-full" placeholder={lang['End date']}
                       startAdornment={<i className="uil-calendar-alt"/>} value={toDate(group.end_date)}/>
            </DatePicker>
        </div>

        <div className="font-semibold pb-2">{lang['Cover image']}</div>
        <div onClick={() => uploadImage().then(url => url && onChange({featured_image_url: url}))}
             className="cursor-pointer bg-secondary rounded-lg h-[120px] flex flex-col justify-center items-center overflow-hidden">
            {group.featured_image_url
                ? <img className="h-full w-full object-cover" src={cfImage(group.featured_image_url, {width: 600, format: 'auto'})} alt=""/>
                : <span className="text-sm text-gray-500"><i className="uil-image-upload text-xl mr-1"/>{lang['Upload']}</span>}
        </div>
        <div className="text-xs text-gray-500 mt-1.5">{lang['Pop-up city cover hint']}</div>
    </div>
}
