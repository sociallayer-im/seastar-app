import MyEvents from '@/app/(normal)/my-events/MyEvents'
import MyEventsAttendedPageData from '@/app/(normal)/my-events/attended/data'


export default async function MyEventsPage() {
    const {attends, restrictedOrders} = await MyEventsAttendedPageData()
    return <MyEvents events={attends} tab="attended" restrictedOrders={restrictedOrders} />
}
