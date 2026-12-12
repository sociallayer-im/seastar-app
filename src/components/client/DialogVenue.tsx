'use client'

import {VenueAvailability, VenueDetail} from '@sola/sdk'
import {Dictionary} from '@/lang'
import MapLinks from '@/components/client/MapLinks'
import {toMapPlace} from '@/utils/maps'
import {formatVenueDate, prefixUrl} from '@/utils'
import {buttonVariants} from '@/components/shadcn/Button'
import {VenueDateOverrides, VenueWeeklyTimeslots} from '@/components/DialogVenueDetail'

export default function DialogVenue({venue, isManager, lang, groupHandle, close}: {
    venue: VenueDetail,
    isManager?: boolean,
    lang: Dictionary,
    groupHandle: string,
    close: () => void
}) {
    const availabilities: VenueAvailability[] = venue.availabilities || []

    return <div className="sm:max-w-[725px] max-w-[365px] w-[95vw] shadow-sm bg-(--background) sm:px-4 rounded-lg px-3 py-4">
        <div className="flex-row-item-center justify-end mb-1">
            <i className="uil-times text-xl cursor-pointer" onClick={close}/>
        </div>
       <div className="max-h-[80svh] overflow-auto">
           {!!venue.image_urls?.length &&
               <div className="flex-row-item-center overflow-auto mb-6">
                   {venue.image_urls.map((img, index) => {
                       return <img
                           className="h-[200px] w-auto mr-4"
                           key={index}
                           src={img} alt=""/>
                   })}
               </div>
           }

           <div className="font-semibold text-2xl">{venue.name}</div>
           <div className="text-gray-500">{venue.about}</div>
           <div className="space-y-1 text-sm mt-6 ">
               <div className="flex">
                   <span className="mr-1">{lang['Capacity']}:</span>
                   <span>{venue.capacity || lang['Unlimited']}</span>
               </div>
               <div className="flex">
                   <span className="mr-1">{lang['Available Date']}:</span>
                   <span>{formatVenueDate(venue, lang)}</span>
               </div>
               {!!toMapPlace(venue.place) &&
                   <div className="flex">
                       <span className="mr-1 shrink-0">{lang['Location']}:</span>
                       <MapLinks place={toMapPlace(venue.place)!} lang={lang} showName/>
                   </div>}
               {!!venue.website &&
                   <div className="flex">
                       <span className="mr-1">Link:</span>
                       <a href={prefixUrl(venue.website)} target={'_blank'} className="text-blue-500 break-all">{venue.website}</a>
                   </div>
               }
           </div>

           <div className="my-6">
               {!!venue.amenities?.length &&
                   <div className="my-3">
                       <div className="font-semibold mb-1 text-lg">{lang['Amenities']}</div>
                       <div className="flex flex-row flex-wrap text-sm">
                           {venue.amenities.map((amenitie, index) => {
                               return <div key={index} className="mr-4 shrink-0 whitespace-nowrap">{amenitie}</div>
                           })}
                       </div>
                   </div>
               }

               <div className="my-6">
                   <div className="font-semibold mb-1 text-lg">{lang['Timeslots']}</div>
                   <VenueWeeklyTimeslots availabilities={availabilities} lang={lang}/>
               </div>

               <VenueDateOverrides availabilities={availabilities} lang={lang}/>
           </div>

           {isManager &&
               <div className="flex justify-end gap-1 mt-4">
                   <a href={`/event/${groupHandle}/venues/edit/${venue.id}`}
                      className={`${buttonVariants({variant: 'ghost', size: 'sm'})} text-primary-foreground`}>
                       <i className="uil-edit-alt mr-1"/>
                       {lang['Edit']}
                   </a>
               </div>
           }
       </div>
    </div>
}
