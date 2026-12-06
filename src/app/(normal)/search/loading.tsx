// Shown while a new search's results load on the server.
export default function SearchLoading() {
    return <div className="min-h-svh w-full">
        <div className="page-width-md pt-8 px-3">
            <div className="h-12 rounded-lg bg-gray-100 animate-pulse"/>
            <div className="flex gap-2 mt-3">
                {[0, 1, 2, 3].map(i => <div key={i} className="h-8 w-16 rounded-lg bg-gray-100 animate-pulse"/>)}
            </div>
            <div className="grid grid-cols-1 gap-3 mt-6">
                {[0, 1, 2, 3].map(i => <div key={i} className="h-[140px] rounded-lg bg-gray-100 animate-pulse"/>)}
            </div>
        </div>
    </div>
}
