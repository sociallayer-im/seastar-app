'use client'

import {Button} from '@/components/shadcn/Button'
import {Dictionary} from '@/lang'
import {edgeTagsGroups} from '@/app/configForSpecifyGroup'
import {useState} from 'react'

export interface TagGroupsFilterProps {
    lang: Dictionary
    allowResetBtn?: boolean
    tags: string[]
    multiple?: boolean
    values?: string[]
    onSelected?: (tags: string[] | undefined) => void
}

export default function TagGroupsFilterProps({tags, values, onSelected, multiple}: TagGroupsFilterProps) {
    const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({})

    const toggleGroup = (groupTitle: string) => {
        setExpandedGroups(prev => ({
            ...prev,
            [groupTitle]: !prev[groupTitle]
        }))
    }

    const handleSelect = (tag: string) => {
        if (values?.includes(tag)) {
            const newValues = values.filter(v => v !== tag)
            onSelected?.(newValues.length ? newValues : undefined)
        } else {
            multiple ? onSelected?.([...values!, tag]) : onSelected?.([tag])
        }
    }

    // Tags grouped by their edgeTagsGroups group, in the order they first
    // appear; tags outside every group are not shown.
    const groupedTags: Record<string, {title: string, tags: string[]}> = {}
    tags.forEach(tag => {
        const group = edgeTagsGroups.find(group => group.tags.includes(tag))
        if (!group) return
        groupedTags[group.title] ??= {title: group.title, tags: []}
        groupedTags[group.title].tags.push(tag)
    })
    const groups = Object.values(groupedTags)

    return <div className="flex flex-col gap-4">
        {groups.map((group, groupIndex) => (
            <div key={groupIndex} className="flex flex-col gap-2 border border-gray-200 rounded-md p-2">
                <div
                    onClick={() => toggleGroup(group.title)}
                    className="justify-between text-sm font-medium cursor-pointer transition-colors flex items-center"
                >
                    <span>{group.title}</span>
                    <i className={`uil ${expandedGroups[group.title] ? 'uil-minus' : 'uil-plus'} text-xl transition-transform`} />
                </div>
                {expandedGroups[group.title] && (
                    <div className="flex flex-row flex-wrap gap-1">
                        {group.tags.map((tag, tagIndex) => {
                            const selected = values?.includes(tag)
                            return (
                                <Button
                                    key={tagIndex}
                                    onClick={() => handleSelect(tag)}
                                    variant={selected ? 'normal' : 'outline'}
                                    size="sm"
                                    className={`border select-none hover:brightness-95 ${selected ? 'border-foreground' : 'border-gray-300'}`}
                                >
                                    <div className="text-xs font-normal">
                                        <div className="font-semibold">{tag}</div>
                                    </div>
                                </Button>
                            )
                        })}
                    </div>
                )}
            </div>
        ))}
    </div>
}