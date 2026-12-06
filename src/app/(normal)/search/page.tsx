import {awaitProps, AsyncProps} from '@/utils'
import SearchPageData, {SearchPageProps} from '@/app/(normal)/search/data'
import {selectLang} from '@/app/actions'
import SearchResult from '@/app/(normal)/search/SearchResult'

export default async function SearchPage(props: AsyncProps<SearchPageProps>) {
    const data = await SearchPageData(await awaitProps(props))
    const {lang} = await selectLang()

    // Keyed by the search, so a new keyword starts from the server's results
    // instead of the previous search's client state.
    return <SearchResult key={`${data.keyword}|${data.tab}`} lang={lang} data={data}/>
}
