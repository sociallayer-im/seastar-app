'use client'

import {useState} from 'react'
import {Dictionary} from '@/lang'
import {Category, GroupDetail, Topic, TopicCollection, getTopics} from '@sola/sdk'
import {CLIENT_MODE} from '@/app/config'
import {getAuth} from '@/utils'
import {Button, buttonVariants} from '@/components/shadcn/Button'
import CardTopic from '@/components/CardTopic'
import usePagedList from './usePagedList'
import FilterChip from './FilterChip'

const PAGE_SIZE = 20

/**
 * The Discussion half of the event home's main column.
 *
 * Topics are fetched on the client rather than on the server with the events:
 * the tab is one of two, and most visitors open the page for the events. Doing
 * both server-side would put the cost of the forum on every event page view.
 */
export default function DiscussionPanel({lang, group, categories, canPost}: {
    lang: Dictionary,
    group: GroupDetail,
    categories: Category[],
    canPost: boolean
}) {
    const [categoryId, setCategoryId] = useState<string | null>(null)
    const [collection, setCollection] = useState<TopicCollection>('latest')
    const [search, setSearch] = useState('')

    // A failed fetch keeps whatever is already on screen: a 404 means the
    // feature or the group's switch is off (the tab should not have rendered),
    // anything else is transient.
    const {items: topics, page, setPage, hasMore, loading} = usePagedList<Topic>(page => getTopics({
        params: {
            filters: {
                group_id: group.id,
                category_id: categoryId || undefined,
                collection,
                search: search || undefined,
                page,
                limit: PAGE_SIZE
            },
            authToken: getAuth()
        },
        clientMode: CLIENT_MODE
    }), [group.id, categoryId, collection, search])

    const reset = (fn: () => void) => { setPage(1); fn() }

    return <div className="my-3">
        <div className="flex-row-item-center justify-between gap-2 mb-3 flex-wrap">
            <div className="flex-row-item-center gap-2 overflow-x-auto">
                <FilterChip active={categoryId === null} onClick={() => reset(() => setCategoryId(null))}>
                    {lang['All Boards']}
                </FilterChip>
                {categories.map(category =>
                    <FilterChip key={category.id}
                        active={categoryId === category.id}
                        onClick={() => reset(() => setCategoryId(category.id))}>
                        {category.name}
                        {/* Anyone who can see a private board already has access;
                            the lock is so the person about to post knows where
                            their words are going. */}
                        {category.visibility !== 'public' && <i className="uil-lock ml-1 text-xs"/>}
                    </FilterChip>
                )}
            </div>

            {canPost &&
                <a href={`/event/${group.name}/discussion/create`}
                    className={`${buttonVariants({variant: 'special'})} shrink-0`}>
                    {lang['New Topic']}
                </a>
            }
        </div>

        <div className="flex-row-item-center gap-2 mb-3">
            <select className="text-sm border border-gray-200 rounded-lg px-2 py-1.5"
                value={collection}
                onChange={e => reset(() => setCollection(e.target.value as TopicCollection))}>
                <option value="latest">{lang['Latest']}</option>
                <option value="newest">{lang['Newest']}</option>
                <option value="unanswered">{lang['Unanswered']}</option>
            </select>
            <input className="flex-1 text-sm border border-gray-200 rounded-lg px-3 py-1.5"
                placeholder={lang['Search']}
                defaultValue={search}
                onKeyDown={e => {
                    if (e.key === 'Enter') reset(() => setSearch((e.target as HTMLInputElement).value))
                }}/>
        </div>

        {!topics.length && !loading
            ? <div className="text-sm text-gray-400 py-16 text-center">
                <div>{lang['No topics yet']}</div>
                {canPost && <div className="mt-1">{lang['Be the first to post']}</div>}
            </div>
            : <div className="flex flex-col gap-3">
                {topics.map(topic =>
                    <CardTopic key={topic.id} topic={topic} lang={lang}
                        href={`/event/${group.name}/discussion/${topic.id}`}/>
                )}
            </div>
        }

        {hasMore &&
            <Button variant="secondary" className="w-full mt-3" disabled={loading}
                onClick={() => setPage(page + 1)}>
                {lang['Load More']}
            </Button>
        }
    </div>
}
