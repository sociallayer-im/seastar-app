import {redirect} from 'next/navigation'

// Pop-up cities are created as groups now: /group/create asks for the city and
// dates, which is the request to be shown on the homepage. Old links land there.
export default function CreatePopupCityRedirect() {
    redirect('/group/create')
}
