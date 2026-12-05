'use client'

import { useState } from "react"
import {
    AVNeeds,
    ExternalCatering
} from "@/app/configForSpecifyGroup"
import { Button } from "@/components/shadcn/Button"
import { EventDraftType } from '@sola/sdk'
import { Dictionary } from "@/lang"
import { Switch } from "@/components/shadcn/Switch"

export interface RequirementTagsSelectorProps {
    event: EventDraftType
    setEvent: (event: EventDraftType) => void
    lang: Dictionary
}

export default function RequirementTagsSelector({ event, setEvent }: RequirementTagsSelectorProps) {
    const [avNeeds, setAvNeeds] = useState(event.requirement_tags?.some(t => AVNeeds.includes(t)))
    const [externalCatering, setExternalCatering] = useState(event.requirement_tags?.some(t => ExternalCatering.includes(t)))

    const updateRequirementTags = (tag: string) => {
        if (event.requirement_tags?.includes(tag)) {
            setEvent({
                ...event,
                requirement_tags: event.requirement_tags.filter((t) => t !== tag),
            })
        } else {
            setEvent({
                ...event,
                requirement_tags: [...(event.requirement_tags || []), tag],
            })
        }
    }

    // Switching a group off also drops its tags from the event.
    const switchGroup = (tags: string[], on: boolean | undefined, setOn: (on: boolean) => void) => {
        const checked = !on
        setOn(checked)
        if (!checked) {
            setEvent({
                ...event,
                requirement_tags: event.requirement_tags?.filter(t => !tags.includes(t)) || null,
            })
        }
    }

    return <div className="">
        <div className="text-base font-semibold mb-2">Service Request</div>
        <div className="mb-8 flex flex-col gap-4 border border-gray-200 rounded-lg p-4">
            <TagGroup title="AV Required" tags={AVNeeds} on={avNeeds}
                      onSwitch={() => switchGroup(AVNeeds, avNeeds, setAvNeeds)}
                      selected={event.requirement_tags} onSelect={updateRequirementTags}/>
            <TagGroup title="External Catering" tags={ExternalCatering} on={externalCatering}
                      onSwitch={() => switchGroup(ExternalCatering, externalCatering, setExternalCatering)}
                      selected={event.requirement_tags} onSelect={updateRequirementTags}/>
        </div>
    </div>
}

function TagGroup({ title, tags, on, onSwitch, selected, onSelect }: {
    title: string
    tags: string[]
    on: boolean | undefined
    onSwitch: () => void
    selected: string[] | null | undefined
    onSelect: (tag: string) => void
}) {
    return <>
        <div className="font-semibold mb-1 flex-row-item-center justify-between">
            <div className="text-sm">{title}</div>
            <Switch checked={on} onCheckedChange={onSwitch} />
        </div>
        {on && (
            <div className="flex-row-item-center flex-wrap! gap-2 -mt-2">
                {tags.map((t, i) => {
                    return (
                        <Button
                            size={"xs"}
                            onClick={() => onSelect(t)}
                            className="text-xs mr-1"
                            variant={
                                selected?.includes(t)
                                    ? "normal"
                                    : "outline"
                            }
                            key={i}
                        >
                            {t}
                        </Button>
                    )
                })}
            </div>
        )}
    </>
}
