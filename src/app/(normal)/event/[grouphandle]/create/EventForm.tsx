"use client"

import type { Dictionary } from "@/lang"
import { CreateEventPageDataType } from "@/app/(normal)/event/[grouphandle]/create/data"
import { useEffect, useRef, useState } from "react"
import { Button, buttonVariants } from "@/components/shadcn/Button"
import useUploadImage from "@/hooks/useUploadImage"
import { Input } from "@/components/shadcn/Input"
import dynamic from "next/dynamic"
import { Switch } from "@/components/shadcn/Switch"
import LocationInput from "@/components/client/LocationInput"
import {
  cfImage,
  checkTrackSuitable,
  eventCoverTimeStr,
  getAuth,
  isEventTimeSuitable,
} from "@/utils"
import SelectedEventHost from "@/components/client/SelectedEventHost"
import useModal from "@/components/client/Modal/useModal"
import SelectedEventBadge from "@/components/client/SelectedEventBadge"
import EventRoleInput from "@/components/client/EventRoleInput"
import TicketForm, {
  Checker,
} from "@/app/(normal)/event/[grouphandle]/create/TicketForm"
import RepeatForm, {
  RepeatFormType,
} from "@/app/(normal)/event/[grouphandle]/create/RepeatForm"
import TracksFilter from "@/components/client/TracksFilter"
import TagsFilter from "@/components/client/TagsFilter"
import { getEventBookingConflict, Event, EventDraftType, EventKind, EventFormField } from "@sola/sdk"
import FormFieldsEditor, { FormFieldDraft } from "@/components/client/FormFieldsEditor"
import { CLIENT_MODE } from "@/app/config"
import { scrollToErrMsg } from "@/components/client/Subscription/uilts"
import dayjs from "@/libs/dayjs"
import { isEdgeCityGroup, eventKinds } from "@/app/configForSpecifyGroup"
import useExternalEvent from "@/hooks/useExternalEvent"
import useConfirmDialog from "@/hooks/useConfirmDialog"
import { EditorRef } from "@/components/client/Editor/RichTextEditor"
import RequirementTagsSelector from "@/components/client/RequirementTagsSelector"
import DropdownMenu from "@/components/client/DropdownMenu"

const RichTextEditorDynamic = dynamic(
  () => import("@/components/client/Editor/RichTextEditor"),
  { ssr: false },
)
const EventDateTimeInput = dynamic(
  () => import("@/components/client/EventDateTimeInput"),
  { ssr: false },
)

// The question-list editor and its draft type are shared with the standalone
// form editor (/forms) so a field type added there is offered here too.
// Re-exported because several callers import it from this module.
export type {FormFieldDraft}

/** The application-form half of the editor. The two travel together because
 *  they are saved by one call — publishing the answers is a property of the
 *  form, not of the event. */
export interface ApplicationFormDraft {
  fields: FormFieldDraft[]
  publicSubmissions: boolean
}

export interface EventFormProps {
  lang: Dictionary
  data: CreateEventPageDataType
  onConfirm?: (eventDraft: EventDraftType, repeatOpt: RepeatFormType, applicationForm: ApplicationFormDraft | null) => void
  onCancel?: (eventDraft: EventDraftType, repeatOpt: RepeatFormType) => void
}

export default function EventForm({
  lang,
  data,
  onConfirm,
  onCancel,
}: EventFormProps) {
  const [draft, setDraft] = useState(data.eventDraft)
  const { uploadImage } = useUploadImage()
  const { showLoading, closeModal } = useModal()
  const { showConfirmDialog } = useConfirmDialog()
  const ticketCheckerRef = useRef<Checker>({ check: undefined })

  // ui
  const [enableNote, setEnableNote] = useState(!!(draft.notes || draft.image_note))
  const [enableMoreSetting, setEnableMoreSetting] = useState(false)
  const [enableTicket, setEnableTicket] = useState(!!draft.tickets?.length)

  // application form
  const existingForm = data.eventDraft.form ?? null
  const [enableApplicationForm, setEnableApplicationForm] = useState(!!existingForm)
  const [publicSubmissions, setPublicSubmissions] = useState(!!existingForm?.public_submissions)
  const [formFields, setFormFields] = useState<FormFieldDraft[]>(
    existingForm?.fields?.map((f, i) => ({ id: f.id, label: f.label, required: f.required, position: i, field_type: f.field_type, options: f.options || [] })) || []
  )

  // repeat form
  const [repeatForm, setRepeatForm] = useState<RepeatFormType>({
    interval: data.recurring?.interval || null,
    event_count: data.recurring?.event_count || 1,
  })

  //editor ref
  const contentEditorRef = useRef<EditorRef>(null)

  // errors
  const [timeError, setTimeError] = useState("")
  const selectedTrack = data.tracks.find(track => track.id === draft.track_id)
  const trackDayError = checkTrackSuitable(draft, selectedTrack, data.groupDetail.timezone)
  const [{event: occupiedEvent, conflict: occupied}, setBookingConflict] = useState<{event: Event | null, conflict: boolean}>({event: null, conflict: false})
  const [tagError, setTagError] = useState("")
  const [titleError, setTitleError] = useState("")
  const venueCapacity = data.venues.find((venue) => venue.id === draft.venue_id)?.capacity
  const participantLimitInvalid = draft.max_participant != null &&
    (!Number.isInteger(draft.max_participant) || draft.max_participant < 0)
  const venueCapacityError = venueCapacity != null && draft.max_participant != null &&
    draft.max_participant > venueCapacity
    ? lang["This venue can hold {} people. Lower the participant limit or choose a larger venue."].replace("{}", String(venueCapacity))
    : ""

  const setCover = async () => {
    const picUrl = await uploadImage()
    setDraft({ ...draft, image_url: picUrl })
  }

  useEffect(() => {
    // onConfirm?.(draft, repeatForm)
  }, [draft, repeatForm])

  useEffect(() => {
    if (typeof window !== "undefined") {
      const currUrl = new URL(window.location.href)
      const preset_event_badge = currUrl.searchParams.get("event_badge")
      if (preset_event_badge) {
        setEnableMoreSetting(true)
        setTimeout(() => {
          document
            .querySelector('div[test-id="selected-event-badge"]')
            ?.scrollIntoView({ behavior: "smooth", block: "center" })
        }, 400)
      }
    }
  }, [])

  useEffect(() => {
    (async () => {
      const venue = data.venues.find((v) => v.id === draft.venue_id)
      const errorMsg = isEventTimeSuitable(
        draft.timezone!,
        draft.start_time!,
        draft.end_time!,
        data.isGroupManager,
        data.isGroupMember,
        venue,
      )
      setTimeError(lang[errorMsg as keyof Dictionary])
      const loading = showLoading()
      try {
        const conflict = await getEventBookingConflict({
          params: {
            startTime: draft.start_time,
            endTime: draft.end_time,
            timezone: draft.timezone!,
            venueId: draft.venue_id,
            excludeEventId: draft.id,
            authToken: getAuth(),
          },
          clientMode: CLIENT_MODE,
        })

        setBookingConflict(conflict)
      } catch (e: unknown) {
        console.error(e)
      } finally {
        closeModal(loading)
      }
    })()
  }, [
    draft.end_time,
    draft.id,
    draft.start_time,
    draft.timezone,
    draft.venue_id,
  ])

  useEffect(() => {
    setTagError(
      !!draft.tags && draft.tags.filter((t) => !t.startsWith(":")).length > 10
        ? lang["The maximum number of tags is 10"]
        : "",
    )
  }, [draft.tags])

  const handleConfirm = async () => {
    if (!draft.title) {
      setTitleError(lang["Event Name is required"])
      scrollToErrMsg()
      return
    } else {
      setTitleError("")
    }

    if (
      participantLimitInvalid ||
      !!venueCapacityError ||
      !!timeError ||
      !!tagError ||
      occupied ||
      !!trackDayError ||
      (ticketCheckerRef.current.check && !ticketCheckerRef.current.check())
    ) {
      scrollToErrMsg()
      return
    }

    const _draft = { ...draft, ...(enableNote ? {} : { notes: null, image_note: null }) }
    if (!enableTicket) {
      _draft.tickets = []
    }

    onConfirm?.(_draft, repeatForm,
      enableApplicationForm ? {fields: formFields, publicSubmissions} : null)
  }

  const handleCancelEvent = async () => {
    onCancel?.(draft, repeatForm)
  }

  const updateRequirementTags = (tag: string) => {
    if (draft.requirement_tags?.includes(tag)) {
      setDraft({
        ...draft,
        requirement_tags: draft.requirement_tags.filter((t) => t !== tag),
      })
    } else {
      setDraft({
        ...draft,
        requirement_tags: [...(draft.requirement_tags || []), tag],
      })
    }
  }

  const { getLumaEvent } = useExternalEvent()

  const handleImportLumaEvent = async () => {
    const eventData = await getLumaEvent(lang)
    if (!eventData) {
      return
    }
    setDraft({ ...draft, ...eventData })
    if (contentEditorRef.current) {
      contentEditorRef.current.initText?.(eventData.content || "")
    }
    showConfirmDialog({
      lang: lang,
      title: lang["External Event Imported Successfully"],
      content:
        lang[
        "Importing external event details will disregard ticket information and online meeting addresses. Please manually edit these details."
        ],
      type: "info",
      hiddenCancelBtn: true,
    })
  }

  return (
    <div className="min-h-svh w-full">
      <div className="page-width min-h-svh px-3 pt-0 pb-16!">
        <div className="pt-4 sm:pt-6 sm:pb-10 font-semibold text-center text-xl relative">
          {draft.id ? lang["Edit Event"] : lang["Create Event"]}

          {!draft.id && (
            <Button
              variant={"ghost"}
              size={"xs"}
              onClick={handleImportLumaEvent}
              className="block! !sm:inline sm:absolute mt-1 sm:mt-0 right-0 top-6 text-sm text-blue-500!"
            >
              <div className="flex-row-item-center">
                <i className="uil-plus-circle mr-1 text-base" />
                <span>{lang["Import External Event"]}</span>
              </div>
            </Button>
          )}

          {!!draft.id && draft.status !== "cancelled" && (
            <Button
              onClick={handleCancelEvent}
              variant={"secondary"}
              size={"sm"}
              className="absolute right-0 text-sm text-red-500!"
            >
              {lang["Cancel Event"]}
            </Button>
          )}
        </div>

        <div className="flex flex-col items-center sm:items-start sm:flex-row w-full">
          <div className="sm:order-2 mt-4 sm:mt-0 mb-8">
            {!draft.image_url ? (
              <div className="mb-4 shrink-0 w-[324px] h-[324px] overflow-hidden mx-auto">
                <div
                  className="default-cover w-[452px] h-[452px]"
                  style={{ transform: "scale(0.72)" }}
                >
                  <div className="webkit-box-clamp-2 font-semibold text-[27px] max-h-[80px] w-[312px] absolute left-[76px] top-[78px]">
                    {draft.title || lang["Event Name"]}
                  </div>
                  <div className="text-lg absolute font-semibold left-[76px] top-[178px]">
                    {eventCoverTimeStr(draft.start_time!, draft.timezone!, lang).date}
                    <br />
                    {eventCoverTimeStr(draft.start_time!, draft.timezone!, lang).time}
                  </div>
                  <div className="text-lg absolute font-semibold left-[76px] top-[240px]">
                    {draft.location}
                  </div>
                </div>
              </div>
            ) : (
              <img
                src={cfImage(draft.image_url, { width: 400, format: 'auto' })}
                alt=""
                className="w-[324px] h-auto mb-4"
              />
            )}
            <Button
              onClick={setCover}
              variant={"secondary"}
              className="block btn mx-auto w-[324px]"
            >
              {lang["Upload Cover"]}
            </Button>
          </div>

          <div className="sm:order-1 sm:mr-8 flex-1 max-w-[644px]">
            {!!data.tracks.length && (
              <>
                <div className="font-semibold mb-1">
                  {lang["Event Programs"]}
                </div>
                <div className="mb-8">
                  <TracksFilter
                    lang={lang}
                    allowResetBtn={false}
                    tracks={data.tracks}
                    values={draft.track_id ? [draft.track_id] : undefined}
                    onSelect={(trackIds) => {
                      setDraft({ ...draft, track_id: trackIds?.[0] || null })
                    }}
                  />
                  {selectedTrack?.is_private && (
                    <p className="mt-2 text-xs text-gray-600">
                      {lang["Only people with access from a valid group pass and group managers can view these events."]}
                    </p>
                  )}
                </div>
              </>
            )}

            <div className="mb-8">
              <div className="font-semibold mb-1">
                {lang["Event Name"]} <span className="text-red-500">*</span>
              </div>
              <Input
                className="w-full"
                placeholder={lang["Input event name"]}
                value={draft.title}
                required
                onChange={(e) => setDraft({ ...draft, title: e.target.value })}
              />
              {!!titleError && (
                <div className="text-red-400 mt-2 text-xs err-msg">
                  {titleError}
                </div>
              )}
            </div>

            <div className="mb-8">
              <div className="font-semibold mb-1">
                {lang["Kind(Optional)"]}
              </div>
              <DropdownMenu
                options={eventKinds}
                value={draft.kind ? eventKinds.filter(k => k.value === draft.kind) : undefined}
                onSelect={(kind) => setDraft({ ...draft, kind: kind[0].value as EventKind })}
                renderOption={(option) => option.label}
                valueKey="value">
                <Input
                  readOnly
                  endAdornment={<img src="/images/dropdown_icon.svg" alt="" />}
                  value={draft.kind || ''}
                  className="w-full"
                  placeholder={lang['Select Kind']} />
              </DropdownMenu>
            </div>

            <div className="mb-8">
              <div className="font-semibold mb-1">
                {lang["When will it happen"]}
              </div>
              <EventDateTimeInput
                lang={lang}
                venues={data.venues}
                state={{ event: draft, setEvent: setDraft }}
              />
              <RepeatForm
                  disabled={!!draft.id || enableApplicationForm}
                  lang={lang}
                  event={draft}
                  repeatForm={repeatForm}
                  onChange={(repeatForm) => setRepeatForm(repeatForm)}
                />
              {enableApplicationForm && !!repeatForm.interval && (
                <div className="text-xs text-orange-500 mt-1">
                  {lang['Application form is not available for recurring events'] || 'Application form is not available for recurring events. Please remove the repeat setting first.'}
                </div>
              )}
              {!!timeError && (
                <div className="text-red-400 mt-2 text-xs err-msg">
                  {timeError}
                </div>
              )}
              {!!trackDayError && (
                <div className="text-red-400 mt-2 text-xs err-msg">
                  {trackDayError}
                </div>
              )}
              {occupied && !occupiedEvent && (
                <div className="text-red-400 mt-2 text-xs err-msg">{lang["This time is already booked"]}</div>
              )}
              {!!occupiedEvent && (
                <div className="text-red-400 mt-2 text-xs err-msg">
                  {
                    lang[
                    "The selected time slot is occupied by another event at the current venue. Occupying event:"
                    ]
                  }
                  <a
                    className="text-blue-400"
                    target="_blank"
                    href={`/event/detail/${occupiedEvent.id}`}
                  >
                    [{occupiedEvent.title}]
                  </a>
                </div>
              )}
            </div>

            <div className="mb-8">
              <div className="font-semibold mb-1">{lang["Location"]}</div>
              <LocationInput
                lang={lang}
                isManager={data.isGroupManager}
                isMember={data.isGroupMember}
                venues={data.venues}
                state={{ event: draft, setEvent: setDraft }}
              />
              {!enableMoreSetting && venueCapacityError && (
                <div className="err-msg text-red-500 text-xs mt-2">{venueCapacityError}</div>
              )}
            </div>

            <div className="mb-8">
              <div className="font-semibold mb-1">{lang["Meeting URL"]}</div>
              <Input
                className="w-full"
                placeholder={lang["Input meeting url"]}
                onChange={(e) => {
                  setDraft({ ...draft, meeting_url: e.target.value })
                }}
                startAdornment={<i className="uil-link text-lg" />}
                value={draft.meeting_url || ""}
              />
            </div>

            <div className="font-semibold mb-1">
              {lang["Event Description"]}
            </div>
            <div className="mb-3 w-full min-h-[226px] bg-secondary rounded-lg">
              <RichTextEditorDynamic
                editorRef={contentEditorRef}
                initText={draft.content || ""}
                onChange={(md) => {
                  setDraft(current => ({ ...current, content: md }))
                }}
              />
            </div>

            <div className="mb-8">
              <div className={`select-none mb-3`}>
                <div className="flex flex-row items-center justify-between w-full">
                  <div className="text-sm">
                    <div className="font-semibold">{lang["Event Note"]}</div>
                    <div className="text-xs text-gray-500 font-normal">
                      {lang["Display after confirming attendance"]}
                    </div>
                  </div>
                  <Switch
                    onClick={() => {
                      setEnableNote(!enableNote)
                    }}
                    checked={enableNote}
                    aria-readonly
                  />
                </div>
              </div>
              <div
                id="event-notes"
                className={`${enableNote ? "" : "h-0"} overflow-hidden`}
              >
                <RichTextEditorDynamic
                  initText={draft.notes || ""}
                  onChange={(md) => {
                    setDraft(current => ({ ...current, notes: md }))
                  }}
                />
                <div className="mt-3">
                  {!!draft.image_note && (
                    <div className="relative inline-block">
                      <img
                        src={cfImage(draft.image_note, { width: 400, format: 'auto' })}
                        alt=""
                        className="max-w-[240px] h-auto rounded-lg border border-gray-200"
                      />
                      <button
                        className="absolute top-1 right-1 text-white bg-black/50 rounded-full w-6 h-6 flex items-center justify-center"
                        onClick={() => setDraft({ ...draft, image_note: null })}
                      >
                        <i className="uil-times" />
                      </button>
                    </div>
                  )}
                  <Button
                    onClick={async () => {
                      const picUrl = await uploadImage()
                      setDraft({ ...draft, image_note: picUrl })
                    }}
                    variant={"secondary"}
                    className="block mt-2"
                  >
                    {lang["Upload Note Image"]}
                  </Button>
                  <div className="text-xs text-gray-500 mt-1">
                    {lang["Note image hint"]}
                  </div>
                </div>
              </div>
            </div>

            {!!data.availableHost.length && (
              <div className="mb-8">
                <div className="font-semibold mb-1">{lang["Host"]}</div>
                <SelectedEventHost
                  lang={lang}
                  availableHost={data.availableHost}
                  state={{ event: draft, setEvent: setDraft }}
                />
              </div>
            )}

            <div className="mb-8">
              <div className="font-semibold">{lang["Custom Host"]}</div>
              <div className="text-xs text-gray-500 font-normal mb-2">
                {lang["When set, this appears as the event host."]}
              </div>
              <EventRoleInput
                lang={lang}
                multiple={false}
                state={{ event: draft, setEvent: setDraft }}
                role={"custom_host" as Solar.EventRoleType}
              />
            </div>

            {!!data.tags?.length && (
              <div className="mb-8">
                <div className="font-semibold mb-1">{lang["Tags"]}</div>
                <TagsFilter
                  allowResetBtn={false}
                  multiple={true}
                  tags={data.tags}
                  lang={lang}
                  onSelected={(tags) => {
                    setDraft({ ...draft, tags: tags?.length ? tags : null })
                  }}
                  values={draft.tags || []}
                />
                {!!tagError && (
                  <div className="text-red-400 mt-2 text-xs err-msg">
                    {tagError}
                  </div>
                )}
              </div>
            )}

            <div className="mb-8">
              <div className="font-semibold mb-1">
                {lang["Invite Co-hosts"]}
              </div>
              <EventRoleInput
                lang={lang}
                state={{ event: draft, setEvent: setDraft }}
                role={"co_host" as Solar.EventRoleType}
              />
            </div>

            <div className="mb-8">
              <div className="font-semibold mb-1">
                {lang["Invite Speakers"]}
              </div>
              <EventRoleInput
                lang={lang}
                state={{ event: draft, setEvent: setDraft }}
                role={"speaker" as Solar.EventRoleType}
              />
            </div>

            {/* Hackathon jury. Listed on the event; unlike co-hosts and
                speakers, a judge cannot edit it (soon EventPolicy::EDITOR_ROLES). */}
            <div className="mb-8">
              <div className="font-semibold mb-1">
                {lang["Invite Judges"]}
              </div>
              <EventRoleInput
                lang={lang}
                state={{ event: draft, setEvent: setDraft }}
                role={"judge" as Solar.EventRoleType}
              />
            </div>

            <div className="mb-8">
              <div className="flex flex-row items-center justify-between w-full mb-2">
                <div className="font-semibold">{lang["Ticket Setting"]}</div>
                <Switch
                  checked={enableTicket}
                  onClick={() => {
                    setEnableTicket(!enableTicket)
                  }}
                />
              </div>

              {enableTicket && (
                <>
                  {/* Designating the group's ticket event changes GROUP state,
                      so only owners/managers see it — and the API ignores the
                      flag from anyone else regardless. */}
                  {data.isGroupManager && (() => {
                    const existingId = data.groupDetail.group_ticket_event_id
                    const takenByAnother = !!existingId && existingId !== draft.id
                    return (
                      <div className="border border-gray-200 rounded-lg p-3 mb-3">
                        <label
                          className={`flex-row-item-center text-sm ${takenByAnother ? "opacity-60" : "cursor-pointer"}`}
                        >
                          <input
                            type="checkbox"
                            className="mr-2"
                            disabled={takenByAnother}
                            checked={!!draft.is_group_ticket_event}
                            onChange={(e) =>
                              setDraft({ ...draft, is_group_ticket_event: e.target.checked })
                            }
                          />
                          <span className="font-semibold">{lang["Group ticket event"]}</span>
                        </label>
                        <div className="text-xs text-gray-500 mt-1">
                          {lang["Group ticket event intro"]}
                        </div>
                        {takenByAnother && (
                          <div className="text-xs text-amber-600 mt-1">
                            {lang["Group ticket event exists"]}{" "}
                            <a
                              className="underline"
                              target="_blank"
                              href={`/event/detail/${existingId}`}
                            >
                              {lang["View"]}
                            </a>
                          </div>
                        )}
                      </div>
                    )
                  })()}
                  <TicketForm
                    timezone={draft.timezone || dayjs.tz.guess()}
                    currProfile={data.currProfile}
                    lang={lang}
                    state={{ event: draft, setEvent: setDraft }}
                    tracks={data.tracks}
                    checker={ticketCheckerRef.current}
                  />
                </>
              )}
            </div>

            <div className="mb-8">
              <div className="border border-gray-200 rounded-lg">
                <div
                  onClick={() => {
                    setEnableMoreSetting(!enableMoreSetting)
                    setTimeout(() => {
                      window.scrollTo({
                        top: document.body.scrollHeight,
                        behavior: "smooth",
                      })
                    }, 500)
                  }}
                  className={`${buttonVariants({ variant: "ghost" })} flex w-full justify-between items-center cursor-pointer`}
                >
                  <div className="font-semibold">{lang["More Settings"]}</div>

                  <div
                    className={`flex items-center ${enableMoreSetting ? "rotate-180" : ""}`}
                  >
                    {enableMoreSetting ? (
                      <i className="uil-sorting text-xl" />
                    ) : (
                      <i className="uil-direction text-xl" />
                    )}
                  </div>
                </div>

                <div
                  className={`transition-all overflow-hidden duration-500 ${enableMoreSetting ? "max-h-[1000px]" : "max-h-0"}`}
                >
                  <div className="p-4">
                    <div className="font-semibold mb-1 text-sm">
                      {lang["Event Badge"]}
                    </div>
                    {!!draft.id ? (
                      <>
                        <div className="text-gray-500 text-xs">
                          {
                            lang[
                            "When an event participant checks in, he or she automatically receives a badge at the end of the event"
                            ]
                          }
                        </div>
                        <SelectedEventBadge
                          currProfile={data.currProfile}
                          lang={lang}
                          state={{ event: draft, setEvent: setDraft }}
                        />
                      </>
                    ) : (
                      <div className="text-gray-500 text-xs">
                        {lang["You can add a badge after creating an event"]}
                      </div>
                    )}

                    <div className="flex-row-item-center justify-between mt-8">
                      <div className="font-semibold mb-1 text-sm">
                        {lang["Maximum participants"]}
                      </div>
                      <Input
                        placeholder={"No limit"}
                        autoComplete={"off"}
                        className="h-8! w-[130px] text-sm"
                        type="number"
                        min={0}
                        max={venueCapacity ?? undefined}
                        step={1}
                        onChange={(e) => {
                          setDraft({
                            ...draft,
                            max_participant: e.currentTarget.value === "" ? null : e.currentTarget.valueAsNumber,
                          })
                        }}
                        value={Number.isFinite(draft.max_participant) ? draft.max_participant ?? "" : ""}
                        endAdornment={
                          draft.max_participant != null ? (
                            <i
                              className="uil-times-circle text-lg cursor-pointer"
                              onClick={() => {
                                setDraft({ ...draft, max_participant: null })
                              }}
                            />
                          ) : (
                            <i className="uil-edit-alt text-lg" />
                          )
                        }
                      />
                    </div>

                    {(participantLimitInvalid || venueCapacityError) && (
                      <div className="err-msg text-red-500 text-xs mt-2">
                        {participantLimitInvalid ? lang["Enter a whole number of participants, 0 or more"] : venueCapacityError}
                      </div>
                    )}

                    <div className="mt-8">
                      <div className="font-semibold mb-1 text-sm">
                        {lang["Display"]}
                      </div>
                      <div
                        onClick={() => {
                          setDraft({ ...draft, visibility: "normal" })
                        }}
                        className={`flex-row-item-center justify-between border cursor-pointer p-2 rounded-lg mt-2 h-auto border-gray-200 w-full text-left hover:bg-gray-100`}
                      >
                        <div>
                          <div className="text-xs font-semibold">
                            {lang["Normal Event"]}
                          </div>
                          <div className="text-gray-500 text-xs font-normal">
                            {
                              lang[
                              "Listed publicly. Who can register still follows the community's registration setting."
                              ]
                            }
                          </div>
                        </div>
                        {draft.visibility !== "unlisted" && draft.visibility !== "open_registration" ? (
                          <i className="shrink-0 ml-2 uil-check-circle text-2xl text-green-500" />
                        ) : (
                          <i className="shrink-0 ml-2 uil-circle text-2xl text-gray-500" />
                        )}
                      </div>
                      {data.groupDetail.can_join_event !== "everyone" && (
                        <div
                          onClick={() => {
                            setDraft({ ...draft, visibility: "open_registration" })
                          }}
                          className={`flex-row-item-center justify-between border cursor-pointer p-2 rounded-lg mt-2 h-auto border-gray-200 w-full text-left hover:bg-gray-100`}
                        >
                          <div>
                            <div className="text-xs font-semibold">
                              {lang["Open Registration"]}
                            </div>
                            <div className="text-gray-500 text-xs font-normal">
                              {
                                lang[
                                "Anyone can register for this event, even though the community normally requires membership to register."
                                ]
                              }
                            </div>
                          </div>
                          {draft.visibility === "open_registration" ? (
                            <i className="shrink-0 ml-2 uil-check-circle text-2xl text-green-500" />
                          ) : (
                            <i className="shrink-0 ml-2 uil-circle text-2xl text-gray-500" />
                          )}
                        </div>
                      )}
                      <div
                        onClick={() => {
                          setDraft({ ...draft, visibility: "unlisted" })
                        }}
                        className={`flex-row-item-center justify-between border cursor-pointer p-2  rounded-lg mt-2 h-auto border-gray-200 w-full text-left hover:bg-gray-100`}
                      >
                        <div>
                          <div className="text-xs font-semibold">
                            {lang["Unlisted Event"]}
                          </div>
                          <div className="text-gray-500 text-xs font-normal">
                            {
                              lang[
                              "Not shown in public listings. Only reachable by direct link, and visible to community members on the My Events page."
                              ]
                            }
                          </div>
                        </div>
                        {draft.visibility === "unlisted" ? (
                          <i className="shrink-0 ml-2 uil-check-circle text-2xl text-green-500" />
                        ) : (
                          <i className="shrink-0 ml-2 uil-circle text-2xl text-gray-500" />
                        )}
                      </div>
                    </div>

                    <div className="mt-8">
                      <div className="flex-row-item-center justify-between">
                        <div>
                          <div className="font-semibold text-sm">
                            {lang["Highlighted"]}
                          </div>
                          <div className="text-gray-500 text-xs">
                            {
                              lang[
                              "Select a highlight event, the event you created will display on the top of the day"
                              ]
                            }
                          </div>
                        </div>
                        <Switch
                          checked={draft.pinned}
                          onClick={() => {
                            setDraft({ ...draft, pinned: !draft.pinned })
                          }}
                        />
                      </div>
                    </div>

                    <div className="mt-8">
                      <div className="flex-row-item-center justify-between">
                        <div>
                          <div className="font-semibold text-sm">
                            {lang["Require approval"]}
                          </div>
                          <div className="text-gray-500 text-xs">
                            {enableApplicationForm
                              ? lang["Always required when an application form is enabled"]
                              : lang["Users must apply and receive approval to attend in the event"]}
                          </div>
                        </div>
                        <Switch
                          checked={!!draft.require_approval || enableApplicationForm}
                          disabled={enableApplicationForm}
                          onClick={() => {
                            if (enableApplicationForm) return
                            setDraft({ ...draft, require_approval: !draft.require_approval })
                          }}
                        />
                      </div>
                    </div>

                    <div className="mt-8">
                      <div className="flex-row-item-center justify-between">
                        <div>
                          <div className="font-semibold text-sm">
                            {lang["Application Form"]}
                          </div>
                          <div className="text-gray-500 text-xs">
                            {lang["Collect info from applicants when they RSVP"]}
                          </div>
                        </div>
                        <Switch
                          checked={enableApplicationForm}
                          onClick={() => {
                            if (enableApplicationForm) {
                              showConfirmDialog({
                                lang,
                                title: lang['Remove Application Form'],
                                type: 'danger',
                                content: lang['Are you sure you want to remove the application form? All questions will be cleared.'] || 'Are you sure you want to remove the application form? All questions will be cleared.',
                                onConfig: () => {
                                  setEnableApplicationForm(false)
                                  setFormFields([])
                                }
                              })
                            } else {
                              setEnableApplicationForm(true)
                              setDraft({ ...draft, require_approval: true })
                            }
                          }}
                        />
                      </div>
                      {enableApplicationForm && (
                        <div className="mt-3">
                          <FormFieldsEditor fields={formFields} setFields={setFormFields} lang={lang} />

                          {/* Same option the standalone editor offers, because
                              it is the same property of the same model: an
                              event's answers are as publishable as a survey's
                              if whoever wrote the questions says so. */}
                          <label className="flex items-start gap-2 text-sm cursor-pointer mt-4">
                            <input type="checkbox" className="mt-1" checked={publicSubmissions}
                              onChange={(e) => setPublicSubmissions(e.target.checked)} />
                            <span>
                              <span className="block">{lang['Public responses']}</span>
                              <span className="block text-xs text-gray-500">
                                {lang['Public responses intro']}
                              </span>
                            </span>
                          </label>
                        </div>
                      )}
                    </div>

                    <div className="mt-8">
                      <div className="flex-row-item-center justify-between">
                        <div>
                          <div className="font-semibold text-sm text-amber-500">
                            {lang["Close Event"]}
                          </div>
                          <div className="text-xs text-amber-500">
                            {
                              lang[
                              "People are no longer able to register for the event"
                              ]
                            }
                          </div>
                        </div>
                        <Switch
                          checked={draft.status === "closed"}
                          disabled={!!draft.status && !["published", "closed"].includes(draft.status)}
                          onCheckedChange={(closed) => {
                            setDraft(current => ({ ...current, status: closed ? "closed" : "published" }))
                          }}
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {draft.status !== "cancelled" ? (
              <div className="grid grid-cols-2 gap-3">
                <Button
                  variant={"secondary"}
                  className="w-full"
                  onClick={() => {
                    window.history.go(-1)
                  }}
                >
                  {lang["Back"]}
                </Button>
                <Button
                  variant={"special"}
                  className="w-full"
                  onClick={handleConfirm}
                >
                  {!draft.id ? lang["Create Event"] : lang["Save"]}
                </Button>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3">
                <Button
                  variant={"secondary"}
                  className="w-full"
                  onClick={() => {
                    window.history.go(-1)
                  }}
                >
                  {lang["Back"]}
                </Button>
                <Button
                  variant={"secondary"}
                  disabled={true}
                  className="w-full"
                >
                  {lang["Event Canceled"]}
                </Button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
