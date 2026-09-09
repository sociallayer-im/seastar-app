'use client'

import {LANG_TYPES, LangType} from '@/lang'
import Cookies from 'js-cookie'
import DropdownMenu from '@/components/client/DropdownMenu'

export default function LangSwitcher(props: { value: LangType, refresh?: boolean }) {
    const langTypes = LANG_TYPES
    const langTypesOpts = langTypes.map(langType => {return {id: langType, label: langType.toUpperCase()}})
    const value = langTypesOpts.find(opt => opt.id === props.value) || langTypesOpts[0]

    const handleSelect = (lang: LangType) => {
        Cookies.set('lang', lang, {expires: 365})
        if (props.refresh) {
            window.location.reload()
        }
    }

    return <DropdownMenu
        align="right"
        options={langTypesOpts}
        value={[value]}
        renderOption={(opt) => <div className="w-14">{opt.label}</div>}
        valueKey="id"
        onSelect={(opts) => handleSelect(opts[0].id)}>
        {props.value.toUpperCase()}
    </DropdownMenu>
}
