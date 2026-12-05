import MyEvents from '@/app/(normal)/my-events/MyEvents'
import myEventList from '@/app/(normal)/my-events/data'

export default async function MyEventsPage() {
    return <MyEvents events={await myEventList('cohosting')} tab="co-hosting"/>
}
