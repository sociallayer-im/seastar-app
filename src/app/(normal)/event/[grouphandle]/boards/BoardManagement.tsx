'use client'

import {useState} from 'react'
import {useRouter} from 'next/navigation'
import {Dictionary} from '@/lang'
import {
    Category, CategoryVisibility, GroupDetail, Team,
    createCategory, updateCategory, deleteCategory
} from '@sola/sdk'
import {CLIENT_MODE} from '@/app/config'
import {getAuth} from '@/utils'
import {Button} from '@/components/shadcn/Button'
import {Input} from '@/components/shadcn/Input'
import {useToast} from '@/components/shadcn/Toast/use-toast'
import useConfirmDialog from '@/hooks/useConfirmDialog'

const VISIBILITIES: CategoryVisibility[] = ['public', 'member', 'manager', 'team']

/**
 * The discussion boards of one group: create, rename, set who may see each,
 * archive. Managers only — the API refuses everyone else.
 *
 * A board with topics cannot be deleted, only archived (soon refuses, since a
 * topic's visibility is entirely its board's). Delete is offered only while
 * the count is zero, so the button never fails.
 */
export default function BoardManagement({lang, group, categories: initial, teams}: {
    lang: Dictionary,
    group: GroupDetail,
    categories: Category[],
    teams: Team[]
}) {
    const router = useRouter()
    const {toast} = useToast()
    const {showConfirmDialog} = useConfirmDialog()

    const [categories, setCategories] = useState(initial)
    const [name, setName] = useState('')
    const [busy, setBusy] = useState(false)
    const [showArchived, setShowArchived] = useState(false)

    const authToken = () => getAuth()!

    const run = async (fn: () => Promise<unknown>) => {
        setBusy(true)
        try {
            await fn()
            // The event home fetches boards server-side for its tab bar.
            router.refresh()
        } catch (e: unknown) {
            toast({variant: 'destructive', title: e instanceof Error ? e.message : 'Failed'})
        } finally {
            setBusy(false)
        }
    }

    const replace = (updated: Category) =>
        setCategories(cs => cs.map(c => c.id === updated.id ? updated : c))

    const add = () => {
        if (!name.trim()) return
        run(async () => {
            const created = await createCategory({
                params: {draft: {group_id: group.id, name: name.trim()}, authToken: authToken()},
                clientMode: CLIENT_MODE
            })
            setCategories([...categories, created])
            setName('')
        })
    }

    const patch = (category: Category, draft: Parameters<typeof updateCategory>[0]['params']['draft']) =>
        run(async () => replace(await updateCategory({
            params: {categoryId: category.id, draft, authToken: authToken()}, clientMode: CLIENT_MODE
        })))

    const rename = (category: Category, next: string) => {
        if (!next.trim() || next === category.name) return
        patch(category, {name: next.trim()})
    }

    const setVisibility = (category: Category, visibility: CategoryVisibility) =>
        patch(category, {visibility, ...(visibility === 'team' ? {} : {team_ids: []})})

    const toggleTeam = (category: Category, teamId: string) => {
        const current = category.teams.map(t => t.id)
        const next = current.includes(teamId) ? current.filter(id => id !== teamId) : [...current, teamId]
        patch(category, {team_ids: next})
    }

    const remove = (category: Category) => showConfirmDialog({
        lang, title: category.name, content: lang['Delete this board?'],
        onConfig: () => run(async () => {
            await deleteCategory({params: {categoryId: category.id, authToken: authToken()}, clientMode: CLIENT_MODE})
            setCategories(cs => cs.filter(c => c.id !== category.id))
        })
    })

    const label = (v: CategoryVisibility) =>
        v === 'public' ? lang['Everyone'] : v === 'member' ? lang['Members of this group']
            : v === 'manager' ? lang['Managers of this group'] : lang['Selected teams']

    const shown = categories.filter(c => showArchived || !c.archived)

    return <div className="max-w-[720px] mx-auto">
        <div className="text-xl font-semibold mb-1">{lang['Discussion Boards']}</div>
        <div className="text-sm text-gray-500 mb-5">{group.nickname || group.name}</div>

        <div className="flex-row-item-center gap-2 mb-6">
            <Input className="flex-1" value={name} placeholder={lang['Board Name']}
                onChange={e => setName(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter') add() }}/>
            <Button variant="special" disabled={busy || !name.trim()} onClick={add}>{lang['New Board']}</Button>
        </div>

        {!shown.length
            ? <div className="text-sm text-gray-400 py-12 text-center">{lang['No boards yet']}</div>
            : <div className="flex flex-col gap-3">
                {shown.map(category =>
                    <div key={category.id} className={`shadow-sm rounded-lg p-4 ${category.archived ? 'opacity-60' : ''}`}>
                        <div className="flex-row-item-center gap-2">
                            <input className="font-semibold flex-1 bg-transparent outline-hidden"
                                defaultValue={category.name}
                                onBlur={e => rename(category, e.target.value)}/>
                            <span className="text-xs text-gray-400">{category.topics_count} {lang['Topics']}</span>
                            {category.topics_count === 0 && !category.archived &&
                                <button className="text-sm text-red-500" onClick={() => remove(category)}>{lang['Delete']}</button>}
                            <button className="text-sm text-blue-500"
                                onClick={() => patch(category, {archived: !category.archived})}>
                                {category.archived ? lang['Unarchive'] : lang['Archive']}
                            </button>
                        </div>

                        <div className="flex-row-item-center gap-2 mt-3 flex-wrap">
                            <span className="text-xs text-gray-500">{lang['Visible to']}</span>
                            {VISIBILITIES.map(v =>
                                <button key={v} disabled={busy} onClick={() => setVisibility(category, v)}
                                    className={`text-xs rounded-full px-2.5 py-1 border duration-200 ${
                                        category.visibility === v ? 'bg-gray-900 text-white border-gray-900' : 'border-gray-200 hover:border-gray-400'}`}>
                                    {label(v)}
                                </button>
                            )}
                        </div>

                        {category.visibility === 'team' &&
                            <div className="flex-row-item-center gap-3 mt-2 flex-wrap text-sm">
                                {!teams.length && <span className="text-gray-400">{lang['No teams yet']}</span>}
                                {teams.map(team =>
                                    <label key={team.id} className="flex-row-item-center gap-1 cursor-pointer">
                                        <input type="checkbox" disabled={busy}
                                            checked={category.teams.some(t => t.id === team.id)}
                                            onChange={() => toggleTeam(category, team.id)}/>
                                        {team.name}
                                    </label>
                                )}
                            </div>
                        }
                    </div>
                )}
            </div>
        }

        {categories.some(c => c.archived) &&
            <button className="text-sm text-gray-500 underline mt-4" onClick={() => setShowArchived(!showArchived)}>
                {showArchived ? lang['Hide archived'] : lang['Show archived']}
            </button>
        }
    </div>
}
