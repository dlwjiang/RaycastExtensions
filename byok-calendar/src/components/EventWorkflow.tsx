import {
  Action,
  ActionPanel,
  Clipboard,
  Color,
  Detail,
  environment,
  Form,
  getPreferenceValues,
  getSelectedText,
  Icon,
  openExtensionPreferences,
  popToRoot,
  showHUD,
  showToast,
  Toast,
  useNavigation,
} from "@raycast/api";
import { showFailureToast, usePromise } from "@raycast/utils";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  formatEventSummary,
  formatLocalDateOnly,
  formatLocalISO,
  parseDateInput,
  resolveCalendarSelection,
} from "../date-utils";
import { getSavedDefaultCalendar, saveDefaultCalendar } from "../default-calendar";
import { createCalendarEvent, EventKitError, listCalendarEvents, listCalendars } from "../eventkit";
import { getEffectiveModel, parseNaturalLanguageEvent } from "../llm";
import { CalendarInfo, ExistingCalendarEvent, ParsedEvent } from "../types";
import { DefaultCalendarPicker } from "./DefaultCalendarPicker";
import {
  computeContextWindow,
  computeDaySlideFrame,
  computeDayTransitionFrame,
  computeMonthDayZoomFrame,
  computeMonthFarMorphFrame,
  computeMonthSlideFrame,
  computeStableTimeAxis,
  computeWeekDayZoomFrame,
  computeWeekMonthMorphFrame,
  computeWeekSlideFrame,
  DayLayoutTransition,
  detectConflicts,
  getExistingEventKey,
  MonthDayZoomTransition,
  MonthFarMorphTransition,
  MonthSlideTransition,
  renderEventVisualization,
  ScheduleStatus,
  TimeAxisWindow,
  WeekDayZoomTransition,
  WeekMonthMorphTransition,
  WeekSlideTransition,
} from "../viz";

function buildProgressSteps(count: number): number[] {
  return Array.from({ length: count }, (_, i) => Number(((i + 1) / count).toFixed(4)));
}

const FAST_SLIDE_STEPS = buildProgressSteps(8);
const LAYOUT_MORPH_STEPS = buildProgressSteps(14);
const CAMERA_MORPH_STEPS = buildProgressSteps(18);
const FAST_SLIDE_FRAME_MS = 20;
const MORPH_FRAME_MS = 24;

interface EventDraft {
  promptText: string;
  title: string;
  calendarId: string;
  isAllDay: boolean;
  startDate: Date;
  endDate: Date;
  location: string;
  alertValue: string;
  url: string;
  notes: string;
  sourceTimezone: string | null;
  sourceTimeSummary: string | null;
  alternateDates: string[];
}

type AnimatableVizKind = "conflict" | "same-day" | "week-timed" | "week-allday" | "month" | "far";

type ActiveVizTransition =
  | {
      type: "day-split";
      direction: "enter-conflict" | "leave-conflict";
      dayKey: string;
      fromStart: Date;
      fromEnd: Date;
      toStart: Date;
      toEnd: Date;
      splitEventKeys: string[];
      overlapLabel?: string;
      stepIndex: number;
    }
  | {
      type: "week-day-zoom";
      direction: "week-to-day" | "day-to-week";
      focusDayKey: string;
      weekDayKey: string;
      fromStart: Date;
      fromEnd: Date;
      toStart: Date;
      toEnd: Date;
      daySideConflict: boolean;
      splitEventKeys: string[];
      overlapLabel?: string;
      stepIndex: number;
    }
  | {
      type: "week-month-morph";
      direction: "week-to-month" | "month-to-week";
      weekMode: "timed" | "allday";
      weekDayKey: string;
      monthDayKey: string;
      fromStart: Date;
      fromEnd: Date;
      toStart: Date;
      toEnd: Date;
      monthSideConflict: boolean;
      overlapLabel?: string;
      stepIndex: number;
    }
  | {
      type: "month-day-zoom";
      direction: "month-to-day" | "day-to-month";
      monthVariant: "month" | "far";
      monthDayKey: string;
      dayKey: string;
      fromStart: Date;
      fromEnd: Date;
      toStart: Date;
      toEnd: Date;
      daySideConflict: boolean;
      splitEventKeys: string[];
      overlapLabel?: string;
      stepIndex: number;
    }
  | {
      type: "month-far-morph";
      direction: "month-to-far" | "far-to-month";
      fromDayKey: string;
      toDayKey: string;
      stepIndex: number;
    }
  | {
      type: "day-slide";
      dayKey: string;
      fromStart: Date;
      fromEnd: Date;
      toStart: Date;
      toEnd: Date;
      hasConflict: boolean;
      splitEventKeys: string[];
      overlapLabel?: string;
      pageDir: -1 | 0 | 1;
      stepIndex: number;
    }
  | {
      type: "week-slide";
      targetKind: "week-timed" | "week-allday";
      fromDayKey: string;
      toDayKey: string;
      fromStart: Date;
      fromEnd: Date;
      toStart: Date;
      toEnd: Date;
      stepIndex: number;
    }
  | {
      type: "month-slide";
      targetKind: "month" | "far";
      fromDayKey: string;
      toDayKey: string;
      stepIndex: number;
    };

function getTransitionSteps(type: ActiveVizTransition["type"]): number[] {
  if (type === "week-day-zoom" || type === "week-month-morph" || type === "month-day-zoom") {
    return CAMERA_MORPH_STEPS;
  }
  if (type === "day-split" || type === "month-far-morph") {
    return LAYOUT_MORPH_STEPS;
  }
  return FAST_SLIDE_STEPS;
}

function getTransitionFrameMs(type: ActiveVizTransition["type"]): number {
  if (type === "day-slide" || type === "week-slide" || type === "month-slide") {
    return FAST_SLIDE_FRAME_MS;
  }
  return MORPH_FRAME_MS;
}

interface VizViewSnapshot {
  dayKey: string;
  kind: AnimatableVizKind;
  startMs: number;
  endMs: number;
  visualStart: Date;
  visualEnd: Date;
  splitEventKeys: string[];
  overlapLabel?: string;
}

function diffDaysLocal(a: Date, b: Date): number {
  const utcA = Date.UTC(a.getFullYear(), a.getMonth(), a.getDate());
  const utcB = Date.UTC(b.getFullYear(), b.getMonth(), b.getDate());
  return Math.round((utcB - utcA) / 86_400_000);
}

const STANDARD_ALERTS: Array<{ value: string; title: string }> = [
  { value: "none", title: "None" },
  { value: "0", title: "At time of event" },
  { value: "5", title: "5 minutes before" },
  { value: "10", title: "10 minutes before" },
  { value: "15", title: "15 minutes before" },
  { value: "30", title: "30 minutes before" },
  { value: "60", title: "1 hour before" },
  { value: "120", title: "2 hours before" },
  { value: "1440", title: "1 day before" },
];

const QUICK_DURATIONS: Array<{ minutes: number; label: string }> = [
  { minutes: 15, label: "15 minutes" },
  { minutes: 30, label: "30 minutes" },
  { minutes: 45, label: "45 minutes" },
  { minutes: 60, label: "1 hour" },
  { minutes: 90, label: "1.5 hours" },
  { minutes: 120, label: "2 hours" },
  { minutes: 180, label: "3 hours" },
];

function formatCustomAlertLabel(minutes: number): string {
  if (minutes === 0) return "At time of event";
  if (minutes % 1440 === 0) {
    const days = minutes / 1440;
    return `${days} ${days === 1 ? "day" : "days"} before`;
  }
  if (minutes % 60 === 0) {
    const hours = minutes / 60;
    return `${hours} ${hours === 1 ? "hour" : "hours"} before`;
  }
  return `${minutes} minutes before`;
}

function formatAlertDisplay(alertValue: string): string {
  if (alertValue === "none") return "None";
  const match = STANDARD_ALERTS.find((a) => a.value === alertValue);
  if (match) return match.title;
  const mins = Number(alertValue);
  return Number.isFinite(mins) && mins >= 0 ? formatCustomAlertLabel(mins) : "None";
}

function buildAlertOptions(alertValue: string): Array<{ value: string; title: string }> {
  if (alertValue === "none" || STANDARD_ALERTS.some((a) => a.value === alertValue)) {
    return STANDARD_ALERTS;
  }
  const mins = Number(alertValue);
  if (!Number.isFinite(mins) || mins < 0) return STANDARD_ALERTS;
  return [...STANDARD_ALERTS, { value: String(mins), title: formatCustomAlertLabel(mins) }];
}

function formatTimeShort(d: Date): string {
  return new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
  }).format(d);
}

function isSafeHttpUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

function shiftDatePreservingTime(date: Date, deltaDays: number): Date {
  return new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate() + deltaDays,
    date.getHours(),
    date.getMinutes(),
    date.getSeconds(),
    0,
  );
}

function toggleAllDayDraft(draft: EventDraft, nextAllDay: boolean, defaultDurationMinutes?: string): EventDraft {
  if (nextAllDay === draft.isAllDay) return draft;
  if (nextAllDay) {
    const sDay = parseDateInput(formatLocalDateOnly(draft.startDate), true);
    const eDay = parseDateInput(formatLocalDateOnly(draft.endDate), true);
    return {
      ...draft,
      isAllDay: true,
      startDate: sDay,
      endDate: eDay < sDay ? sDay : eDay,
      sourceTimezone: null,
      sourceTimeSummary: null,
    };
  }
  const defaultDur = Math.max(15, Number.parseInt(defaultDurationMinutes || "60", 10) || 60);
  const timedStart = new Date(
    draft.startDate.getFullYear(),
    draft.startDate.getMonth(),
    draft.startDate.getDate(),
    9,
    0,
    0,
    0,
  );
  return {
    ...draft,
    isAllDay: false,
    startDate: timedStart,
    endDate: new Date(timedStart.getTime() + defaultDur * 60_000),
  };
}

async function buildDraftFromParsed(
  parsed: ParsedEvent,
  promptText: string,
  availableCalendars: CalendarInfo[],
): Promise<EventDraft> {
  const parsedStart = parseDateInput(parsed.startDate, parsed.isAllDay);
  const parsedEnd = parseDateInput(parsed.endDate, parsed.isAllDay);
  const savedDefault = await getSavedDefaultCalendar();
  const selection = resolveCalendarSelection(
    availableCalendars,
    parsed.suggestedCalendar,
    savedDefault.calendarLabel,
    savedDefault.calendarId,
  );
  let calendarId = "";
  if (selection.calendarId) {
    calendarId = selection.calendarId;
  } else if (selection.ambiguousMatches && selection.ambiguousMatches.length > 0) {
    const names = selection.ambiguousMatches.map((c) => `${c.title} (${c.source})`).join(", ");
    await showToast({
      style: Toast.Style.Animated,
      title: `Multiple calendars named "${selection.query}"`,
      message: `Press ⌘L to pick one: ${names}`,
    });
  }

  return {
    promptText,
    title: parsed.title,
    calendarId,
    isAllDay: parsed.isAllDay,
    startDate: parsedStart,
    endDate: parsedEnd,
    location: parsed.location,
    alertValue: parsed.alertMinutes !== null ? String(parsed.alertMinutes) : "none",
    url: parsed.url,
    notes: parsed.notes,
    sourceTimezone: parsed.sourceTimezone ?? null,
    sourceTimeSummary: parsed.sourceTimeSummary ?? null,
    alternateDates: parsed.alternateDates ?? [],
  };
}

async function saveEventDraft(
  draft: EventDraft,
  calendars: CalendarInfo[],
  calendarError: string | null,
  onCalendarNotFound: () => void,
): Promise<boolean> {
  const trimmedTitle = draft.title.trim();
  if (!trimmedTitle) {
    await showToast({
      style: Toast.Style.Failure,
      title: "Title is required",
    });
    return false;
  }

  if (calendars.length === 0) {
    await showToast({
      style: Toast.Style.Failure,
      title: "Calendar access unavailable",
      message: calendarError ?? "Press ⌘⇧C to retry loading calendars.",
    });
    return false;
  }

  if (!draft.calendarId) {
    await showToast({
      style: Toast.Style.Failure,
      title: "Select a calendar first",
      message: "Press ⌘L to pick a calendar or ⌘E to edit details.",
    });
    return false;
  }

  const safeStart = draft.startDate ?? new Date();
  const safeEnd = draft.endDate ?? new Date(safeStart.getTime() + 60 * 60_000);
  if (!draft.isAllDay && safeEnd.getTime() <= safeStart.getTime()) {
    await showToast({
      style: Toast.Style.Failure,
      title: "End time must be after start time",
    });
    return false;
  }
  if (draft.isAllDay && formatLocalDateOnly(safeEnd) < formatLocalDateOnly(safeStart)) {
    await showToast({
      style: Toast.Style.Failure,
      title: "End date cannot be before start date",
    });
    return false;
  }

  const toast = await showToast({
    style: Toast.Style.Animated,
    title: "Saving event…",
  });

  let created;
  try {
    const alertMinutes =
      draft.alertValue !== "none" && Number.isFinite(Number(draft.alertValue)) ? [Number(draft.alertValue)] : [];

    created = await createCalendarEvent({
      calendarId: draft.calendarId,
      title: trimmedTitle,
      startDate: draft.isAllDay ? formatLocalDateOnly(safeStart) : formatLocalISO(safeStart),
      endDate: draft.isAllDay ? formatLocalDateOnly(safeEnd) : formatLocalISO(safeEnd),
      isAllDay: draft.isAllDay,
      location: draft.location.trim() || undefined,
      notes: draft.notes.trim() || undefined,
      url: draft.url.trim() || undefined,
      alertMinutes,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    toast.style = Toast.Style.Failure;
    toast.title = "Failed to save event";
    toast.message = message;
    if (err instanceof EventKitError && err.code === "CALENDAR_NOT_FOUND") {
      onCalendarNotFound();
    }
    return false;
  }

  try {
    const summary = formatEventSummary(
      parseDateInput(created.startDate, created.isAllDay),
      parseDateInput(created.endDate, created.isAllDay),
      created.isAllDay,
    );
    await toast.hide();
    await showHUD(`✓ ${created.title} · ${summary} (${created.calendarTitle})`);
    await popToRoot();
  } catch {
    // Ignore post-save UI cleanup failures
  }
  return true;
}

// =========================================================================
// PUSHED SCREEN: REFINE NATURAL-LANGUAGE PROMPT
// =========================================================================
interface RefinePromptFormProps {
  initialPrompt: string;
  calendars: CalendarInfo[];
  calendarError: string | null;
  prefs: Preferences;
  modelLabel: string;
  onParsed: (draft: EventDraft) => void;
  onCalendarsReloaded: (calendars: CalendarInfo[], error: string | null) => void;
}

function RefinePromptForm({
  initialPrompt,
  calendars: initialCalendars,
  calendarError: initialCalendarError,
  prefs,
  modelLabel,
  onParsed,
  onCalendarsReloaded,
}: RefinePromptFormProps) {
  const { pop } = useNavigation();
  const [promptText, setPromptText] = useState<string>(initialPrompt);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [calendars, setCalendars] = useState<CalendarInfo[]>(initialCalendars);
  const [calendarError, setCalendarError] = useState<string | null>(initialCalendarError);
  const activeAbortRef = useRef<AbortController | null>(null);
  const parseRequestIdRef = useRef<number>(0);

  useEffect(() => {
    return () => {
      activeAbortRef.current?.abort();
    };
  }, []);

  const handleReloadCalendars = useCallback(async () => {
    try {
      const loaded = await listCalendars();
      setCalendars(loaded);
      setCalendarError(null);
      onCalendarsReloaded(loaded, null);
      await showToast({
        style: Toast.Style.Success,
        title: `Loaded ${loaded.length} ${loaded.length === 1 ? "calendar" : "calendars"}`,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      const isTimeout = err instanceof EventKitError && err.code === "PERMISSION_TIMEOUT";
      setCalendarError(msg);
      onCalendarsReloaded(calendars, msg);
      await showFailureToast(err, {
        title: isTimeout ? "Calendar permission timed out" : "Calendar access needed",
      });
    }
  }, [calendars, onCalendarsReloaded]);

  const runParse = useCallback(
    async (textToParse: string) => {
      const cleaned = textToParse.trim();
      if (!cleaned) {
        await showToast({
          style: Toast.Style.Failure,
          title: "Enter an event description first",
        });
        return;
      }

      activeAbortRef.current?.abort();
      const controller = new AbortController();
      activeAbortRef.current = controller;
      const reqId = ++parseRequestIdRef.current;

      setPromptText(cleaned);
      setIsLoading(true);
      const toast = await showToast({
        style: Toast.Style.Animated,
        title: "Parsing event…",
        message: modelLabel,
      });

      try {
        const parsed = await parseNaturalLanguageEvent(cleaned, prefs, calendars, new Date(), controller.signal);
        if (reqId !== parseRequestIdRef.current || controller.signal.aborted) {
          return;
        }
        const nextDraft = await buildDraftFromParsed(parsed, cleaned, calendars);
        toast.style = Toast.Style.Success;
        toast.title = "Ready to confirm";
        toast.message = "↵ Save · ⌥Arrows Adjust · ⌘E Edit";
        onParsed(nextDraft);
        pop();
      } catch (err) {
        if (reqId !== parseRequestIdRef.current || controller.signal.aborted) {
          return;
        }
        const message = err instanceof Error ? err.message : String(err);
        toast.style = Toast.Style.Failure;
        toast.title = "Failed to parse event";
        toast.message = message;
        if (message.toLowerCase().includes("api key")) {
          toast.primaryAction = {
            title: "Open Preferences",
            onAction: () => openExtensionPreferences(),
          };
        }
      } finally {
        if (reqId === parseRequestIdRef.current) {
          setIsLoading(false);
        }
      }
    },
    [calendars, modelLabel, onParsed, pop, prefs],
  );

  const handleLoadClipboard = async () => {
    const clip = ((await Clipboard.readText()) ?? "").trim();
    if (!clip) {
      await showToast({ style: Toast.Style.Failure, title: "Clipboard is empty" });
      return;
    }
    await runParse(clip);
  };

  const handleLoadSelection = async () => {
    try {
      const sel = (await getSelectedText()).trim();
      if (!sel) {
        await showToast({ style: Toast.Style.Failure, title: "No text selected" });
        return;
      }
      await runParse(sel);
    } catch (err) {
      await showFailureToast(err, { title: "Could not read selected text" });
    }
  };

  return (
    <Form
      isLoading={isLoading}
      navigationTitle="Refine Prompt"
      actions={
        <ActionPanel>
          <Action.SubmitForm title="Parse with AI" icon={Icon.Stars} onSubmit={() => void runParse(promptText)} />
          <Action
            title="Back to Visual Preview"
            icon={Icon.Eye}
            shortcut={{ modifiers: ["cmd"], key: "b" }}
            onAction={pop}
          />
          <Action
            title="Paste & Parse Clipboard"
            icon={Icon.Clipboard}
            shortcut={{ modifiers: ["cmd", "shift"], key: "v" }}
            onAction={() => void handleLoadClipboard()}
          />
          <Action
            title="Parse Selected Text"
            icon={Icon.Text}
            shortcut={{ modifiers: ["cmd", "shift"], key: "s" }}
            onAction={() => void handleLoadSelection()}
          />
          <Action
            title="Retry Calendar Access"
            icon={Icon.ArrowClockwise}
            shortcut={{ modifiers: ["cmd", "shift"], key: "c" }}
            onAction={() => void handleReloadCalendars()}
          />
          <Action
            title="Open Extension Preferences"
            icon={Icon.Gear}
            shortcut={{ modifiers: ["cmd", "shift"], key: "," }}
            onAction={openExtensionPreferences}
          />
        </ActionPanel>
      }
    >
      <Form.TextArea
        id="prompt"
        title="Natural Language"
        placeholder="e.g. Dinner with Sam next Thursday 7pm at Nopa remind me 30m before — or paste an email / Slack message"
        value={promptText}
        onChange={setPromptText}
        autoFocus
      />
      <Form.Description
        title="Model"
        text={`${modelLabel} · Writes to macOS Calendar (two-way synced with Google Calendar)`}
      />
      {calendarError && <Form.Description title="Calendar Status" text={`${calendarError} (Press ⌘⇧C to retry.)`} />}
    </Form>
  );
}

// =========================================================================
// PUSHED SCREEN: FULL EDIT FORM (EDGE CASES)
// =========================================================================
interface EditEventFormProps {
  initialDraft: EventDraft;
  calendars: CalendarInfo[];
  calendarError: string | null;
  prefs: Preferences;
  modelLabel: string;
  onDraftChange: (draft: EventDraft) => void;
  onCalendarsReloaded: (calendars: CalendarInfo[], error: string | null) => void;
}

function EditEventForm({
  initialDraft,
  calendars: initialCalendars,
  calendarError: initialCalendarError,
  prefs,
  modelLabel,
  onDraftChange,
  onCalendarsReloaded,
}: EditEventFormProps) {
  const { pop } = useNavigation();
  const [draft, setDraft] = useState<EventDraft>(initialDraft);
  const [calendars, setCalendars] = useState<CalendarInfo[]>(initialCalendars);
  const [calendarError, setCalendarError] = useState<string | null>(initialCalendarError);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const isSavingRef = useRef<boolean>(false);

  const alertOptions = useMemo(() => buildAlertOptions(draft.alertValue), [draft.alertValue]);

  const updateDraft = useCallback(
    (updater: (prev: EventDraft) => EventDraft) => {
      setDraft((prev) => {
        const next = updater(prev);
        onDraftChange(next);
        return next;
      });
    },
    [onDraftChange],
  );

  const handleReloadCalendars = useCallback(
    async (showSuccessToast = true) => {
      try {
        const [loaded, savedDefault] = await Promise.all([listCalendars(), getSavedDefaultCalendar()]);
        setCalendars(loaded);
        setCalendarError(null);
        onCalendarsReloaded(loaded, null);
        updateDraft((prev) => {
          if (prev.calendarId && loaded.some((c) => c.id === prev.calendarId)) {
            return prev;
          }
          const resolved = resolveCalendarSelection(loaded, null, savedDefault.calendarLabel, savedDefault.calendarId);
          return { ...prev, calendarId: resolved.calendarId ?? "" };
        });
        if (showSuccessToast) {
          await showToast({
            style: Toast.Style.Success,
            title: `Loaded ${loaded.length} ${loaded.length === 1 ? "calendar" : "calendars"}`,
          });
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        const isTimeout = err instanceof EventKitError && err.code === "PERMISSION_TIMEOUT";
        setCalendarError(msg);
        onCalendarsReloaded(calendars, msg);
        await showFailureToast(err, {
          title: isTimeout ? "Calendar permission timed out" : "Calendar access needed",
        });
      }
    },
    [calendars, onCalendarsReloaded, updateDraft],
  );

  const handleSave = async () => {
    if (isSavingRef.current) return;
    isSavingRef.current = true;
    setIsLoading(true);
    try {
      await saveEventDraft(draft, calendars, calendarError, () => {
        void handleReloadCalendars(false);
      });
    } finally {
      isSavingRef.current = false;
      setIsLoading(false);
    }
  };

  return (
    <Form
      isLoading={isLoading}
      navigationTitle="Edit Event Details"
      actions={
        <ActionPanel>
          <Action.SubmitForm
            title={isLoading ? "Saving…" : "Save Event"}
            icon={Icon.Calendar}
            onSubmit={() => void handleSave()}
          />
          <Action
            title="Back to Visual Preview"
            icon={Icon.Eye}
            shortcut={{ modifiers: ["cmd"], key: "b" }}
            onAction={pop}
          />
          <Action.Push
            title="Refine Prompt"
            icon={Icon.Pencil}
            shortcut={{ modifiers: ["cmd"], key: "r" }}
            target={
              <RefinePromptForm
                initialPrompt={draft.promptText}
                calendars={calendars}
                calendarError={calendarError}
                prefs={prefs}
                modelLabel={modelLabel}
                onParsed={(nextDraft) => {
                  setDraft(nextDraft);
                  onDraftChange(nextDraft);
                }}
                onCalendarsReloaded={(loaded, err) => {
                  setCalendars(loaded);
                  setCalendarError(err);
                  onCalendarsReloaded(loaded, err);
                }}
              />
            }
          />
          <Action.Push
            title="Set Default Calendar"
            icon={Icon.Star}
            target={
              <DefaultCalendarPicker
                onSelected={(cal) => {
                  if (cal) {
                    updateDraft((prev) => ({ ...prev, calendarId: cal.id }));
                  }
                }}
              />
            }
          />
          <Action
            title="Retry Calendar Access"
            icon={Icon.ArrowClockwise}
            shortcut={{ modifiers: ["cmd", "shift"], key: "c" }}
            onAction={() => void handleReloadCalendars(true)}
          />
          <Action
            title="Open Extension Preferences"
            icon={Icon.Gear}
            shortcut={{ modifiers: ["cmd", "shift"], key: "," }}
            onAction={openExtensionPreferences}
          />
        </ActionPanel>
      }
    >
      {calendarError && (
        <Form.Description
          title="Calendar Access"
          text={`${calendarError} (Press ⌘⇧C to retry without losing your edits.)`}
        />
      )}

      <Form.TextField
        id="title"
        title="Title"
        placeholder="Event title"
        value={draft.title}
        onChange={(value) => updateDraft((prev) => ({ ...prev, title: value }))}
      />

      {calendars.length > 0 && (
        <Form.Dropdown
          id="calendarId"
          title="Calendar"
          value={draft.calendarId}
          onChange={(value) => {
            if (value === draft.calendarId) return;
            updateDraft((prev) => ({ ...prev, calendarId: value }));
            const chosen = calendars.find((c) => c.id === value);
            if (chosen) {
              void saveDefaultCalendar(chosen).catch((err) => {
                void showFailureToast(err, { title: "Failed to save default calendar" });
              });
            }
          }}
        >
          {!draft.calendarId && <Form.Dropdown.Item value="" title="Select a calendar…" />}
          {calendars.map((cal) => (
            <Form.Dropdown.Item
              key={cal.id}
              value={cal.id}
              title={cal.source ? `${cal.title} (${cal.source})` : cal.title}
              icon={{ source: Icon.Dot, tintColor: cal.color }}
            />
          ))}
        </Form.Dropdown>
      )}

      <Form.Checkbox
        id="isAllDay"
        label="All-day event"
        value={draft.isAllDay}
        onChange={(checked) => updateDraft((prev) => toggleAllDayDraft(prev, checked, prefs.defaultDurationMinutes))}
      />

      <Form.DatePicker
        id="startDate"
        title="Starts"
        type={draft.isAllDay ? Form.DatePicker.Type.Date : Form.DatePicker.Type.DateTime}
        value={draft.startDate}
        onChange={(newStart) => {
          if (!newStart) return;
          updateDraft((prev) => {
            const prevDuration = Math.max(15 * 60_000, prev.endDate.getTime() - prev.startDate.getTime());
            let nextEnd = prev.endDate;
            if (!prev.isAllDay && newStart.getTime() >= prev.endDate.getTime()) {
              nextEnd = new Date(newStart.getTime() + prevDuration);
            } else if (prev.isAllDay && formatLocalDateOnly(newStart) > formatLocalDateOnly(prev.endDate)) {
              nextEnd = newStart;
            }
            return {
              ...prev,
              startDate: newStart,
              endDate: nextEnd,
              alternateDates: [],
              sourceTimezone: null,
              sourceTimeSummary: null,
            };
          });
        }}
      />

      <Form.DatePicker
        id="endDate"
        title="Ends"
        type={draft.isAllDay ? Form.DatePicker.Type.Date : Form.DatePicker.Type.DateTime}
        value={draft.endDate}
        onChange={(newEnd) => {
          if (newEnd) {
            updateDraft((prev) => ({ ...prev, endDate: newEnd }));
          }
        }}
      />

      <Form.Separator />

      <Form.TextField
        id="location"
        title="Location"
        placeholder="Optional location or room"
        value={draft.location}
        onChange={(value) => updateDraft((prev) => ({ ...prev, location: value }))}
      />

      <Form.Dropdown
        id="alert"
        title="Alert"
        value={draft.alertValue}
        onChange={(value) => updateDraft((prev) => ({ ...prev, alertValue: value }))}
      >
        {alertOptions.map((opt) => (
          <Form.Dropdown.Item key={opt.value} value={opt.value} title={opt.title} />
        ))}
      </Form.Dropdown>

      <Form.TextField
        id="url"
        title="URL"
        placeholder="Optional meeting link"
        value={draft.url}
        onChange={(value) => updateDraft((prev) => ({ ...prev, url: value }))}
      />

      <Form.TextArea
        id="notes"
        title="Notes"
        placeholder="Optional notes"
        value={draft.notes}
        onChange={(value) => updateDraft((prev) => ({ ...prev, notes: value }))}
      />
    </Form>
  );
}

// =========================================================================
// VISUAL CONFIRMATION SCREEN (PUSHED FROM PROMPT, OR ROOT WHEN LAUNCHED DIRECTLY)
// =========================================================================
interface ConfirmEventViewProps {
  initialDraft: EventDraft;
  calendars: CalendarInfo[];
  calendarError: string | null;
  prefs: Preferences;
  modelLabel: string;
  isRoot: boolean;
  forceDayView?: boolean;
  entryFromMonthVariant?: "month" | "far";
  initialSchedule?: {
    windowStart: string;
    windowEnd: string;
    events: ExistingCalendarEvent[];
  };
  onDraftSync?: (draft: EventDraft) => void;
  onReturnFromDayView?: (snapshot: VizViewSnapshot) => void;
  onCalendarsReloaded?: (calendars: CalendarInfo[], error: string | null) => void;
  onPromptUpdated?: (promptText: string) => void;
}

function shouldStartInMonthView(draft: EventDraft, forceDayView: boolean): boolean {
  if (forceDayView) return false;
  const now = new Date();
  const deltaDays = diffDaysLocal(now, draft.startDate);
  const spanDays = Math.max(1, diffDaysLocal(draft.startDate, draft.endDate) + 1);
  const dayKey = formatLocalDateOnly(draft.startDate);
  const endDayKey = formatLocalDateOnly(draft.endDate);
  const crossesMidnightTimed = !draft.isAllDay && dayKey !== endDayKey;
  if (draft.sourceTimezone && !draft.isAllDay) return false;
  if (crossesMidnightTimed && spanDays <= 2) return false;
  if (spanDays > 1) return false;
  if (draft.alternateDates.length > 0 && deltaDays >= 0 && deltaDays <= 21) return false;
  return deltaDays < -2 || deltaDays > 6;
}

function ConfirmEventView({
  initialDraft,
  calendars: initialCalendars,
  calendarError: initialCalendarError,
  prefs,
  modelLabel,
  isRoot,
  forceDayView = false,
  entryFromMonthVariant,
  initialSchedule,
  onDraftSync,
  onReturnFromDayView,
  onCalendarsReloaded,
  onPromptUpdated,
}: ConfirmEventViewProps) {
  const { push, pop } = useNavigation();
  const [draft, setDraft] = useState<EventDraft>(initialDraft);
  const [calendars, setCalendars] = useState<CalendarInfo[]>(initialCalendars);
  const [calendarError, setCalendarError] = useState<string | null>(initialCalendarError);
  const [isBusy, setIsBusy] = useState<boolean>(false);
  const [lockedToMonthView, setLockedToMonthView] = useState<boolean>(() =>
    shouldStartInMonthView(initialDraft, forceDayView),
  );

  const timeAxisRef = useRef<TimeAxisWindow | null>(
    initialDraft.isAllDay ? null : computeStableTimeAxis(initialDraft.startDate, initialDraft.endDate, null, 8),
  );
  const prevVizViewRef = useRef<VizViewSnapshot | null>(null);
  const latestSnapshotRef = useRef<VizViewSnapshot | null>(null);
  const inFlightTransitionRef = useRef<ActiveVizTransition | null>(null);
  const onReturnFromDayViewRef = useRef(onReturnFromDayView);
  onReturnFromDayViewRef.current = onReturnFromDayView;
  const didSaveRef = useRef<boolean>(false);
  const [returnEpoch, setReturnEpoch] = useState<number>(0);
  const [activeVizTransition, setActiveVizTransition] = useState<ActiveVizTransition | null>(() => {
    if (!forceDayView || !entryFromMonthVariant || initialDraft.isAllDay) return null;
    const initialDayKey = formatLocalDateOnly(initialDraft.startDate);
    const initialConflicts = detectConflicts(
      initialDraft.startDate,
      initialDraft.endDate,
      false,
      initialSchedule?.events ?? [],
    );
    const hasInitialConflict = initialConflicts.overlappingTimed.length > 0;
    const splitEventKeys = initialConflicts.overlappingTimed.map((c) => getExistingEventKey(c.event));
    const overlapLabel = hasInitialConflict
      ? initialConflicts.overlappingTimed.length === 1
        ? `${initialConflicts.overlappingTimed[0].overlapMinutes}m Overlap`
        : `${initialConflicts.overlappingTimed.length} Overlaps`
      : undefined;
    return {
      type: "month-day-zoom",
      direction: "month-to-day",
      monthVariant: entryFromMonthVariant,
      monthDayKey: initialDayKey,
      dayKey: initialDayKey,
      fromStart: initialDraft.startDate,
      fromEnd: initialDraft.endDate,
      toStart: initialDraft.startDate,
      toEnd: initialDraft.endDate,
      daySideConflict: hasInitialConflict,
      splitEventKeys,
      overlapLabel,
      stepIndex: 0,
    };
  });
  const isSavingRef = useRef<boolean>(false);
  const isParsingRef = useRef<boolean>(false);
  const activeAbortRef = useRef<AbortController | null>(null);
  const parseRequestIdRef = useRef<number>(0);
  const didMountDraftSyncRef = useRef<boolean>(false);

  useEffect(() => {
    return () => {
      activeAbortRef.current?.abort();
      if (forceDayView && !isSavingRef.current && !didSaveRef.current && latestSnapshotRef.current) {
        onReturnFromDayViewRef.current?.(latestSnapshotRef.current);
      }
    };
  }, [forceDayView]);

  useEffect(() => {
    if (!didMountDraftSyncRef.current) {
      didMountDraftSyncRef.current = true;
      return;
    }
    onDraftSync?.(draft);
  }, [draft, onDraftSync]);

  const selectedCalendar = useMemo(
    () => calendars.find((c) => c.id === draft.calendarId) ?? null,
    [calendars, draft.calendarId],
  );
  const alertOptions = useMemo(() => buildAlertOptions(draft.alertValue), [draft.alertValue]);

  const preferMonthView = !forceDayView && lockedToMonthView;

  const contextWindow = useMemo(
    () => computeContextWindow(draft.startDate, draft.endDate, draft.isAllDay, new Date(), preferMonthView),
    [draft.startDate, draft.endDate, draft.isAllDay, preferMonthView],
  );

  const matchesInitialSchedule = Boolean(
    initialSchedule &&
    Date.parse(initialSchedule.windowStart) <= Date.parse(contextWindow.windowStart) &&
    Date.parse(initialSchedule.windowEnd) >= Date.parse(contextWindow.windowEnd),
  );
  const canFetchSchedule = Boolean(!calendarError && calendars.length > 0);
  const {
    data: fetchedExistingEvents,
    isLoading: isScheduleLoading,
    error: scheduleError,
    revalidate: revalidateSchedule,
  } = usePromise(
    async (windowStart: string, windowEnd: string) => listCalendarEvents(windowStart, windowEnd),
    [contextWindow.windowStart, contextWindow.windowEnd],
    {
      execute: canFetchSchedule && !matchesInitialSchedule,
    },
  );

  const resolvedExistingEvents = matchesInitialSchedule ? initialSchedule!.events : fetchedExistingEvents;
  const scheduleStatus: ScheduleStatus =
    calendarError || (!matchesInitialSchedule && scheduleError)
      ? "error"
      : !matchesInitialSchedule && (!canFetchSchedule || isScheduleLoading || resolvedExistingEvents === undefined)
        ? "loading"
        : "ready";

  const existingEvents: ExistingCalendarEvent[] = useMemo(
    () => (scheduleStatus === "ready" ? (resolvedExistingEvents ?? []) : []),
    [resolvedExistingEvents, scheduleStatus],
  );

  const handleCalendarsSync = useCallback(
    (loaded: CalendarInfo[], err: string | null) => {
      setCalendars(loaded);
      setCalendarError(err);
      onCalendarsReloaded?.(loaded, err);
    },
    [onCalendarsReloaded],
  );

  const reloadCalendars = useCallback(
    async (showSuccessToast = false) => {
      try {
        const [loaded, savedDefault] = await Promise.all([listCalendars(), getSavedDefaultCalendar()]);
        handleCalendarsSync(loaded, null);
        setDraft((prev) => {
          if (prev.calendarId && loaded.some((c) => c.id === prev.calendarId)) {
            return prev;
          }
          const resolved = resolveCalendarSelection(loaded, null, savedDefault.calendarLabel, savedDefault.calendarId);
          return { ...prev, calendarId: resolved.calendarId ?? "" };
        });
        if (showSuccessToast) {
          await showToast({
            style: Toast.Style.Success,
            title: `Loaded ${loaded.length} ${loaded.length === 1 ? "calendar" : "calendars"}`,
          });
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        const isTimeout = err instanceof EventKitError && err.code === "PERMISSION_TIMEOUT";
        handleCalendarsSync(calendars, msg);
        await showFailureToast(err, {
          title: isTimeout ? "Calendar permission timed out" : "Calendar access needed",
        });
      }
    },
    [calendars, handleCalendarsSync],
  );

  const applyNewDraft = useCallback(
    (nextDraft: EventDraft) => {
      setDraft(nextDraft);
      setLockedToMonthView(shouldStartInMonthView(nextDraft, forceDayView));
      timeAxisRef.current = nextDraft.isAllDay
        ? null
        : computeStableTimeAxis(nextDraft.startDate, nextDraft.endDate, null, 8);
      prevVizViewRef.current = null;
      inFlightTransitionRef.current = null;
      setActiveVizTransition(null);
      onPromptUpdated?.(nextDraft.promptText);
    },
    [forceDayView, onPromptUpdated],
  );

  const handleReparse = useCallback(async () => {
    const cleaned = draft.promptText.trim();
    if (!cleaned) return;

    activeAbortRef.current?.abort();
    const controller = new AbortController();
    activeAbortRef.current = controller;
    const reqId = ++parseRequestIdRef.current;

    isParsingRef.current = true;
    setIsBusy(true);
    const toast = await showToast({
      style: Toast.Style.Animated,
      title: "Reparsing event…",
      message: modelLabel,
    });

    try {
      const parsed = await parseNaturalLanguageEvent(cleaned, prefs, calendars, new Date(), controller.signal);
      if (reqId !== parseRequestIdRef.current || controller.signal.aborted) {
        return;
      }
      const nextDraft = await buildDraftFromParsed(parsed, cleaned, calendars);
      applyNewDraft(nextDraft);
      toast.style = Toast.Style.Success;
      toast.title = "Ready to confirm";
      toast.message = "↵ Save · ⌥Arrows Adjust · ⌘E Edit";
    } catch (err) {
      if (reqId !== parseRequestIdRef.current || controller.signal.aborted) {
        return;
      }
      const message = err instanceof Error ? err.message : String(err);
      toast.style = Toast.Style.Failure;
      toast.title = "Failed to parse event";
      toast.message = message;
      if (message.toLowerCase().includes("api key")) {
        toast.primaryAction = {
          title: "Open Preferences",
          onAction: () => openExtensionPreferences(),
        };
      }
    } finally {
      if (reqId === parseRequestIdRef.current) {
        isParsingRef.current = false;
        setIsBusy(false);
      }
    }
  }, [applyNewDraft, calendars, draft.promptText, modelLabel, prefs]);

  const handleSnapToDateKey = useCallback((targetDateKey: string) => {
    setDraft((prev) => {
      const targetDay = parseDateInput(targetDateKey, true);
      const currentStartDay = parseDateInput(formatLocalDateOnly(prev.startDate), true);
      const deltaDays = Math.round((targetDay.getTime() - currentStartDay.getTime()) / 86_400_000);
      if (deltaDays === 0) return prev;
      const prevKey = formatLocalDateOnly(prev.startDate);
      const nextAlts = prev.alternateDates.filter((k) => k !== targetDateKey);
      if (!nextAlts.includes(prevKey)) nextAlts.push(prevKey);
      nextAlts.sort();
      return {
        ...prev,
        startDate: shiftDatePreservingTime(prev.startDate, deltaDays),
        endDate: shiftDatePreservingTime(prev.endDate, deltaDays),
        alternateDates: nextAlts,
      };
    });
  }, []);

  const handleNudgeDays = useCallback(
    (deltaDays: number) => {
      if (draft.alternateDates.length > 0) {
        const currentKey = formatLocalDateOnly(draft.startDate);
        const candidates =
          deltaDays < 0
            ? draft.alternateDates.filter((k) => k < currentKey).sort()
            : draft.alternateDates.filter((k) => k > currentKey).sort();
        const picked = deltaDays < 0 ? candidates[candidates.length - 1] : candidates[0];
        if (picked) {
          handleSnapToDateKey(picked);
          return;
        }
      }
      setDraft((prev) => ({
        ...prev,
        startDate: shiftDatePreservingTime(prev.startDate, deltaDays),
        endDate: shiftDatePreservingTime(prev.endDate, deltaDays),
        alternateDates: [],
      }));
    },
    [draft.alternateDates, draft.startDate, handleSnapToDateKey],
  );

  const handleShiftMinutes = useCallback((deltaMinutes: number) => {
    setDraft((prev) => {
      if (prev.isAllDay) return prev;
      const deltaMs = deltaMinutes * 60_000;
      return {
        ...prev,
        startDate: new Date(prev.startDate.getTime() + deltaMs),
        endDate: new Date(prev.endDate.getTime() + deltaMs),
        sourceTimezone: null,
        sourceTimeSummary: null,
      };
    });
  }, []);

  const handleSetDurationMinutes = useCallback((minutes: number) => {
    setDraft((prev) => {
      if (prev.isAllDay) return prev;
      return {
        ...prev,
        endDate: new Date(prev.startDate.getTime() + minutes * 60_000),
      };
    });
  }, []);

  const handleToggleAllDay = useCallback(() => {
    setDraft((prev) => toggleAllDayDraft(prev, !prev.isAllDay, prefs.defaultDurationMinutes));
  }, [prefs.defaultDurationMinutes]);

  const handleSnapToFreeSlot = useCallback((freeStart: Date) => {
    setDraft((prev) => {
      const durationMs = Math.max(15 * 60_000, prev.endDate.getTime() - prev.startDate.getTime());
      return {
        ...prev,
        startDate: freeStart,
        endDate: new Date(freeStart.getTime() + durationMs),
        sourceTimezone: null,
        sourceTimeSummary: null,
      };
    });
    void showToast({
      style: Toast.Style.Success,
      title: `Moved to ${formatTimeShort(freeStart)}`,
    });
  }, []);

  const handleSave = async () => {
    if (isSavingRef.current || isParsingRef.current) return;
    isSavingRef.current = true;
    setIsBusy(true);
    try {
      const saved = await saveEventDraft(draft, calendars, calendarError, () => {
        void reloadCalendars(false);
      });
      if (saved) {
        didSaveRef.current = true;
      }
    } finally {
      isSavingRef.current = false;
      setIsBusy(false);
    }
  };

  // Compute smooth visual transitions across all calendar scales and intra-view nudges:
  // 1) Week <-> Month spatial camera morph (timed & all-day, both directions)
  // 2) Week <-> Single-Day zoom (e.g. Tomorrow <-> Today or Conflict)
  // 3) Month/Far <-> Single-Day zoom (Enter into Day View, Esc back out, or direct jumps)
  // 4) Month <-> 12-Month Horizon morph
  // 5) Single-Day conflict (2-col) <-> clear (1-col) split
  // 6) Fast intra-view glides (day time/page slide, week slide, month pill/page slide)
  const vizTransitionPlan = useMemo(() => {
    const emptyPlan = {
      effectiveTransition: null as ActiveVizTransition | null,
      dayFrame: null as DayLayoutTransition | null,
      weekDayZoomFrame: null as WeekDayZoomTransition | null,
      weekSlideFrame: null as WeekSlideTransition | null,
      monthSlideFrame: null as MonthSlideTransition | null,
      weekMonthMorphFrame: null as WeekMonthMorphTransition | null,
      monthDayZoomFrame: null as MonthDayZoomTransition | null,
      monthFarMorphFrame: null as MonthFarMorphTransition | null,
      snapshot: null as VizViewSnapshot | null,
    };

    if (returnEpoch < 0) {
      return emptyPlan;
    }

    const now = new Date();
    const dayKey = formatLocalDateOnly(draft.startDate);
    const endDayKey = formatLocalDateOnly(draft.endDate);
    const deltaDays = diffDaysLocal(now, draft.startDate);
    const spanDays = Math.max(1, diffDaysLocal(draft.startDate, draft.endDate) + 1);
    const sameMonth =
      draft.startDate.getFullYear() === draft.endDate.getFullYear() &&
      draft.startDate.getMonth() === draft.endDate.getMonth();
    const crossesMidnightTimed = !draft.isAllDay && dayKey !== endDayKey;
    const hasAlternates = draft.alternateDates.length > 0;
    const conflicts = detectConflicts(draft.startDate, draft.endDate, draft.isAllDay, existingEvents);
    const hasTimedConflict = !draft.isAllDay && conflicts.overlappingTimed.length > 0;
    const isNearTerm = deltaDays >= -2 && deltaDays <= 6;

    let targetKind: AnimatableVizKind | null = null;
    if (forceDayView && !draft.isAllDay) {
      targetKind = hasTimedConflict ? "conflict" : "same-day";
    } else if (!preferMonthView && hasTimedConflict && isNearTerm) {
      targetKind = "conflict";
    } else if (draft.sourceTimezone && !draft.isAllDay) {
      targetKind = null;
    } else if (crossesMidnightTimed && spanDays <= 2) {
      targetKind = null;
    } else if (spanDays > 1 && !sameMonth) {
      targetKind = null;
    } else if (spanDays > 1 && sameMonth) {
      targetKind = null;
    } else if (hasAlternates && deltaDays >= 0 && deltaDays <= 21) {
      targetKind = null;
    } else if (!preferMonthView && deltaDays === 0 && !draft.isAllDay) {
      targetKind = "same-day";
    } else if (!preferMonthView && isNearTerm && !draft.isAllDay) {
      targetKind = "week-timed";
    } else if (!preferMonthView && isNearTerm && draft.isAllDay) {
      targetKind = "week-allday";
    } else if (deltaDays > 90 || draft.startDate.getFullYear() > now.getFullYear() + (now.getMonth() >= 10 ? 1 : 0)) {
      targetKind = "far";
    } else {
      targetKind = "month";
    }

    if (!targetKind) {
      return emptyPlan;
    }

    const startMs = draft.startDate.getTime();
    const endMs = draft.endDate.getTime();
    const splitEventKeys = conflicts.overlappingTimed.map((c) => getExistingEventKey(c.event));
    const overlapLabel = hasTimedConflict
      ? conflicts.overlappingTimed.length === 1
        ? `${conflicts.overlappingTimed[0].overlapMinutes}m Overlap`
        : `${conflicts.overlappingTimed.length} Overlaps`
      : undefined;

    const isTargetDayView = targetKind === "conflict" || targetKind === "same-day";
    const isTargetWeekView = targetKind === "week-timed" || targetKind === "week-allday";
    const isTargetMonthLike = targetKind === "month" || targetKind === "far";

    let effectiveTransition: ActiveVizTransition | null = null;
    const prev = prevVizViewRef.current;
    const currentTransition = activeVizTransition ?? inFlightTransitionRef.current;

    if (
      currentTransition &&
      currentTransition.type === "day-split" &&
      currentTransition.dayKey === dayKey &&
      ((currentTransition.direction === "leave-conflict" && targetKind === "same-day") ||
        (currentTransition.direction === "enter-conflict" && targetKind === "conflict"))
    ) {
      effectiveTransition = {
        ...currentTransition,
        toStart: draft.startDate,
        toEnd: draft.endDate,
        splitEventKeys: targetKind === "conflict" ? splitEventKeys : currentTransition.splitEventKeys,
        overlapLabel: targetKind === "conflict" ? overlapLabel : currentTransition.overlapLabel,
      };
    } else if (
      currentTransition &&
      currentTransition.type === "week-day-zoom" &&
      ((currentTransition.direction === "week-to-day" && isTargetDayView && currentTransition.focusDayKey === dayKey) ||
        (currentTransition.direction === "day-to-week" &&
          targetKind === "week-timed" &&
          currentTransition.weekDayKey === dayKey))
    ) {
      effectiveTransition = {
        ...currentTransition,
        toStart: draft.startDate,
        toEnd: draft.endDate,
        daySideConflict:
          currentTransition.direction === "week-to-day" ? targetKind === "conflict" : currentTransition.daySideConflict,
        splitEventKeys:
          currentTransition.direction === "week-to-day" ? splitEventKeys : currentTransition.splitEventKeys,
        overlapLabel: currentTransition.direction === "week-to-day" ? overlapLabel : currentTransition.overlapLabel,
      };
    } else if (
      currentTransition &&
      currentTransition.type === "week-month-morph" &&
      ((currentTransition.direction === "week-to-month" &&
        targetKind === "month" &&
        currentTransition.monthDayKey === dayKey) ||
        (currentTransition.direction === "month-to-week" &&
          isTargetWeekView &&
          currentTransition.weekDayKey === dayKey &&
          currentTransition.weekMode === (targetKind === "week-allday" ? "allday" : "timed")))
    ) {
      effectiveTransition = {
        ...currentTransition,
        toStart: draft.startDate,
        toEnd: draft.endDate,
        monthSideConflict:
          currentTransition.direction === "week-to-month" ? hasTimedConflict : currentTransition.monthSideConflict,
        overlapLabel: currentTransition.direction === "week-to-month" ? overlapLabel : currentTransition.overlapLabel,
      };
    } else if (
      currentTransition &&
      currentTransition.type === "month-day-zoom" &&
      ((currentTransition.direction === "month-to-day" && isTargetDayView && currentTransition.dayKey === dayKey) ||
        (currentTransition.direction === "day-to-month" &&
          isTargetMonthLike &&
          currentTransition.monthDayKey === dayKey))
    ) {
      effectiveTransition = {
        ...currentTransition,
        toStart: draft.startDate,
        toEnd: draft.endDate,
        daySideConflict:
          currentTransition.direction === "month-to-day"
            ? targetKind === "conflict"
            : currentTransition.daySideConflict,
        splitEventKeys:
          currentTransition.direction === "month-to-day" ? splitEventKeys : currentTransition.splitEventKeys,
        overlapLabel: currentTransition.direction === "month-to-day" ? overlapLabel : currentTransition.overlapLabel,
      };
    } else if (
      currentTransition &&
      currentTransition.type === "month-far-morph" &&
      ((currentTransition.direction === "month-to-far" &&
        targetKind === "far" &&
        currentTransition.toDayKey === dayKey) ||
        (currentTransition.direction === "far-to-month" &&
          targetKind === "month" &&
          currentTransition.toDayKey === dayKey))
    ) {
      effectiveTransition = currentTransition;
    } else if (
      currentTransition &&
      currentTransition.type === "day-slide" &&
      isTargetDayView &&
      currentTransition.dayKey === dayKey &&
      currentTransition.hasConflict === (targetKind === "conflict") &&
      currentTransition.toStart.getTime() === startMs &&
      currentTransition.toEnd.getTime() === endMs
    ) {
      effectiveTransition = {
        ...currentTransition,
        splitEventKeys,
        overlapLabel,
      };
    } else if (
      currentTransition &&
      currentTransition.type === "week-slide" &&
      isTargetWeekView &&
      currentTransition.targetKind === targetKind &&
      currentTransition.toDayKey === dayKey &&
      currentTransition.toStart.getTime() === startMs &&
      currentTransition.toEnd.getTime() === endMs
    ) {
      effectiveTransition = currentTransition;
    } else if (
      currentTransition &&
      currentTransition.type === "month-slide" &&
      isTargetMonthLike &&
      currentTransition.targetKind === targetKind &&
      currentTransition.toDayKey === dayKey
    ) {
      effectiveTransition = currentTransition;
    } else if (prev) {
      const wasDayView = prev.kind === "conflict" || prev.kind === "same-day";
      const wasWeekView = prev.kind === "week-timed" || prev.kind === "week-allday";
      const wasMonthLike = prev.kind === "month" || prev.kind === "far";

      if (wasWeekView && targetKind === "month") {
        effectiveTransition = {
          type: "week-month-morph",
          direction: "week-to-month",
          weekMode: prev.kind === "week-allday" ? "allday" : "timed",
          weekDayKey: prev.dayKey,
          monthDayKey: dayKey,
          fromStart: prev.visualStart,
          fromEnd: prev.visualEnd,
          toStart: draft.startDate,
          toEnd: draft.endDate,
          monthSideConflict: hasTimedConflict,
          overlapLabel,
          stepIndex: 0,
        };
      } else if (prev.kind === "month" && isTargetWeekView) {
        effectiveTransition = {
          type: "week-month-morph",
          direction: "month-to-week",
          weekMode: targetKind === "week-allday" ? "allday" : "timed",
          weekDayKey: dayKey,
          monthDayKey: prev.dayKey,
          fromStart: prev.visualStart,
          fromEnd: prev.visualEnd,
          toStart: draft.startDate,
          toEnd: draft.endDate,
          monthSideConflict: Boolean(prev.overlapLabel),
          overlapLabel: prev.overlapLabel,
          stepIndex: 0,
        };
      } else if (prev.kind === "week-timed" && isTargetDayView) {
        effectiveTransition = {
          type: "week-day-zoom",
          direction: "week-to-day",
          focusDayKey: dayKey,
          weekDayKey: prev.dayKey,
          fromStart: prev.visualStart,
          fromEnd: prev.visualEnd,
          toStart: draft.startDate,
          toEnd: draft.endDate,
          daySideConflict: targetKind === "conflict",
          splitEventKeys,
          overlapLabel,
          stepIndex: 0,
        };
      } else if (wasDayView && targetKind === "week-timed") {
        effectiveTransition = {
          type: "week-day-zoom",
          direction: "day-to-week",
          focusDayKey: prev.dayKey,
          weekDayKey: dayKey,
          fromStart: prev.visualStart,
          fromEnd: prev.visualEnd,
          toStart: draft.startDate,
          toEnd: draft.endDate,
          daySideConflict: prev.kind === "conflict",
          splitEventKeys: prev.splitEventKeys,
          overlapLabel: prev.overlapLabel,
          stepIndex: 0,
        };
      } else if (wasMonthLike && isTargetDayView) {
        effectiveTransition = {
          type: "month-day-zoom",
          direction: "month-to-day",
          monthVariant: prev.kind === "far" ? "far" : "month",
          monthDayKey: prev.dayKey,
          dayKey,
          fromStart: prev.visualStart,
          fromEnd: prev.visualEnd,
          toStart: draft.startDate,
          toEnd: draft.endDate,
          daySideConflict: targetKind === "conflict",
          splitEventKeys,
          overlapLabel,
          stepIndex: 0,
        };
      } else if (wasDayView && isTargetMonthLike) {
        effectiveTransition = {
          type: "month-day-zoom",
          direction: "day-to-month",
          monthVariant: targetKind === "far" ? "far" : "month",
          monthDayKey: dayKey,
          dayKey: prev.dayKey,
          fromStart: prev.visualStart,
          fromEnd: prev.visualEnd,
          toStart: draft.startDate,
          toEnd: draft.endDate,
          daySideConflict: prev.kind === "conflict",
          splitEventKeys: prev.splitEventKeys,
          overlapLabel: prev.overlapLabel,
          stepIndex: 0,
        };
      } else if (prev.kind === "month" && targetKind === "far") {
        effectiveTransition = {
          type: "month-far-morph",
          direction: "month-to-far",
          fromDayKey: prev.dayKey,
          toDayKey: dayKey,
          stepIndex: 0,
        };
      } else if (prev.kind === "far" && targetKind === "month") {
        effectiveTransition = {
          type: "month-far-morph",
          direction: "far-to-month",
          fromDayKey: prev.dayKey,
          toDayKey: dayKey,
          stepIndex: 0,
        };
      } else if (wasDayView && isTargetDayView && prev.dayKey === dayKey && prev.kind !== targetKind) {
        const direction = targetKind === "same-day" ? "leave-conflict" : "enter-conflict";
        effectiveTransition = {
          type: "day-split",
          direction,
          dayKey,
          fromStart: prev.visualStart,
          fromEnd: prev.visualEnd,
          toStart: draft.startDate,
          toEnd: draft.endDate,
          splitEventKeys: direction === "leave-conflict" ? prev.splitEventKeys : splitEventKeys,
          overlapLabel: direction === "leave-conflict" ? prev.overlapLabel : overlapLabel,
          stepIndex: 0,
        };
      } else if (
        wasDayView &&
        isTargetDayView &&
        (prev.dayKey !== dayKey || prev.startMs !== startMs || prev.endMs !== endMs)
      ) {
        const pageDir: -1 | 0 | 1 = prev.dayKey === dayKey ? 0 : dayKey > prev.dayKey ? 1 : -1;
        effectiveTransition = {
          type: "day-slide",
          dayKey,
          fromStart: prev.visualStart,
          fromEnd: prev.visualEnd,
          toStart: draft.startDate,
          toEnd: draft.endDate,
          hasConflict: targetKind === "conflict",
          splitEventKeys,
          overlapLabel,
          pageDir,
          stepIndex: 0,
        };
      } else if (
        (targetKind === "week-timed" || targetKind === "week-allday") &&
        prev.kind === targetKind &&
        (prev.dayKey !== dayKey || prev.startMs !== startMs || prev.endMs !== endMs)
      ) {
        effectiveTransition = {
          type: "week-slide",
          targetKind,
          fromDayKey: prev.dayKey,
          toDayKey: dayKey,
          fromStart: prev.visualStart,
          fromEnd: prev.visualEnd,
          toStart: draft.startDate,
          toEnd: draft.endDate,
          stepIndex: 0,
        };
      } else if (
        (targetKind === "month" || targetKind === "far") &&
        prev.kind === targetKind &&
        prev.dayKey !== dayKey
      ) {
        effectiveTransition = {
          type: "month-slide",
          targetKind,
          fromDayKey: prev.dayKey,
          toDayKey: dayKey,
          stepIndex: 0,
        };
      }
    }

    let dayFrame: DayLayoutTransition | null = null;
    let weekDayZoomFrame: WeekDayZoomTransition | null = null;
    let weekSlideFrame: WeekSlideTransition | null = null;
    let monthSlideFrame: MonthSlideTransition | null = null;
    let weekMonthMorphFrame: WeekMonthMorphTransition | null = null;
    let monthDayZoomFrame: MonthDayZoomTransition | null = null;
    let monthFarMorphFrame: MonthFarMorphTransition | null = null;

    if (effectiveTransition) {
      const steps = getTransitionSteps(effectiveTransition.type);
      const progress = steps[Math.min(effectiveTransition.stepIndex, steps.length - 1)];
      if (effectiveTransition.type === "day-split") {
        dayFrame = computeDayTransitionFrame(
          effectiveTransition.direction,
          progress,
          effectiveTransition.fromStart,
          effectiveTransition.fromEnd,
          effectiveTransition.toStart,
          effectiveTransition.toEnd,
          effectiveTransition.splitEventKeys,
          effectiveTransition.overlapLabel,
        );
      } else if (effectiveTransition.type === "day-slide") {
        if (progress < 0.999) {
          dayFrame = computeDaySlideFrame(
            progress,
            effectiveTransition.fromStart,
            effectiveTransition.fromEnd,
            effectiveTransition.toStart,
            effectiveTransition.toEnd,
            effectiveTransition.hasConflict,
            effectiveTransition.splitEventKeys,
            effectiveTransition.overlapLabel,
            effectiveTransition.pageDir,
          );
        }
      } else if (effectiveTransition.type === "week-day-zoom") {
        if (progress < 0.999) {
          weekDayZoomFrame = computeWeekDayZoomFrame(
            effectiveTransition.direction,
            progress,
            effectiveTransition.focusDayKey,
            effectiveTransition.weekDayKey,
            effectiveTransition.fromStart,
            effectiveTransition.fromEnd,
            effectiveTransition.toStart,
            effectiveTransition.toEnd,
            effectiveTransition.daySideConflict,
            effectiveTransition.splitEventKeys,
            effectiveTransition.overlapLabel,
          );
        }
      } else if (effectiveTransition.type === "week-month-morph") {
        if (progress < 0.999) {
          weekMonthMorphFrame = computeWeekMonthMorphFrame(
            effectiveTransition.direction,
            effectiveTransition.weekMode,
            progress,
            effectiveTransition.weekDayKey,
            effectiveTransition.monthDayKey,
            effectiveTransition.fromStart,
            effectiveTransition.fromEnd,
            effectiveTransition.toStart,
            effectiveTransition.toEnd,
            effectiveTransition.monthSideConflict,
            effectiveTransition.overlapLabel,
          );
        }
      } else if (effectiveTransition.type === "month-day-zoom") {
        if (progress < 0.999) {
          monthDayZoomFrame = computeMonthDayZoomFrame(
            effectiveTransition.direction,
            effectiveTransition.monthVariant,
            progress,
            effectiveTransition.monthDayKey,
            effectiveTransition.dayKey,
            effectiveTransition.fromStart,
            effectiveTransition.fromEnd,
            effectiveTransition.toStart,
            effectiveTransition.toEnd,
            effectiveTransition.daySideConflict,
            effectiveTransition.splitEventKeys,
            effectiveTransition.overlapLabel,
          );
        }
      } else if (effectiveTransition.type === "month-far-morph") {
        if (progress < 0.999) {
          monthFarMorphFrame = computeMonthFarMorphFrame(
            effectiveTransition.direction,
            progress,
            effectiveTransition.fromDayKey,
            effectiveTransition.toDayKey,
          );
        }
      } else if (effectiveTransition.type === "week-slide") {
        if (progress < 0.999) {
          weekSlideFrame = computeWeekSlideFrame(
            progress,
            effectiveTransition.fromDayKey,
            effectiveTransition.toDayKey,
            effectiveTransition.fromStart,
            effectiveTransition.fromEnd,
            effectiveTransition.toStart,
            effectiveTransition.toEnd,
          );
        }
      } else if (effectiveTransition.type === "month-slide") {
        if (progress < 0.999) {
          monthSlideFrame = computeMonthSlideFrame(
            progress,
            effectiveTransition.fromDayKey,
            effectiveTransition.toDayKey,
          );
        }
      }
    }

    const visualStart =
      dayFrame?.visualStartDate ??
      weekDayZoomFrame?.visualStartDate ??
      weekMonthMorphFrame?.visualStartDate ??
      monthDayZoomFrame?.visualStartDate ??
      weekSlideFrame?.visualStartDate ??
      draft.startDate;
    const visualEnd =
      dayFrame?.visualEndDate ??
      weekDayZoomFrame?.visualEndDate ??
      weekMonthMorphFrame?.visualEndDate ??
      monthDayZoomFrame?.visualEndDate ??
      weekSlideFrame?.visualEndDate ??
      draft.endDate;

    const snapshot: VizViewSnapshot = {
      dayKey,
      kind: targetKind,
      startMs,
      endMs,
      visualStart,
      visualEnd,
      splitEventKeys:
        targetKind === "conflict"
          ? splitEventKeys
          : effectiveTransition?.type === "day-split"
            ? effectiveTransition.splitEventKeys
            : [],
      overlapLabel: hasTimedConflict
        ? overlapLabel
        : effectiveTransition?.type === "day-split"
          ? effectiveTransition.overlapLabel
          : undefined,
    };

    return {
      effectiveTransition,
      dayFrame,
      weekDayZoomFrame,
      weekSlideFrame,
      monthSlideFrame,
      weekMonthMorphFrame,
      monthDayZoomFrame,
      monthFarMorphFrame,
      snapshot,
    };
  }, [
    draft.isAllDay,
    draft.startDate,
    draft.endDate,
    draft.sourceTimezone,
    draft.alternateDates,
    existingEvents,
    activeVizTransition,
    forceDayView,
    preferMonthView,
    returnEpoch,
  ]);

  useEffect(() => {
    prevVizViewRef.current = vizTransitionPlan.snapshot;
    latestSnapshotRef.current = vizTransitionPlan.snapshot;
    if (
      !forceDayView &&
      !lockedToMonthView &&
      vizTransitionPlan.snapshot &&
      (vizTransitionPlan.snapshot.kind === "month" || vizTransitionPlan.snapshot.kind === "far")
    ) {
      setLockedToMonthView(true);
    }
    const tr = vizTransitionPlan.effectiveTransition;
    if (!tr) {
      inFlightTransitionRef.current = null;
      if (activeVizTransition !== null) {
        setActiveVizTransition(null);
      }
      return;
    }

    const steps = getTransitionSteps(tr.type);
    if (tr.stepIndex >= steps.length - 1) {
      inFlightTransitionRef.current = null;
      if (activeVizTransition !== null) {
        setActiveVizTransition(null);
      }
      return;
    }

    inFlightTransitionRef.current = tr;
    const timer = setTimeout(() => {
      setActiveVizTransition({ ...tr, stepIndex: tr.stepIndex + 1 });
    }, getTransitionFrameMs(tr.type));

    return () => {
      clearTimeout(timer);
    };
  }, [vizTransitionPlan, activeVizTransition, forceDayView, lockedToMonthView]);

  const viz = useMemo(() => {
    const stableAxis = draft.isAllDay
      ? null
      : computeStableTimeAxis(draft.startDate, draft.endDate, timeAxisRef.current, 8);
    if (!draft.isAllDay) {
      timeAxisRef.current = stableAxis;
    }
    return renderEventVisualization({
      title: draft.title || "Untitled Event",
      startDate: draft.startDate,
      endDate: draft.endDate,
      isAllDay: draft.isAllDay,
      calendarTitle: selectedCalendar?.title,
      calendarColor: selectedCalendar?.color,
      location: draft.location,
      sourceTimezone: draft.sourceTimezone,
      sourceTimeSummary: draft.sourceTimeSummary,
      alternateDates: draft.alternateDates,
      existingEvents,
      scheduleStatus,
      appearance: environment.appearance,
      timeAxis: stableAxis,
      dayTransition: vizTransitionPlan.dayFrame,
      weekDayZoom: vizTransitionPlan.weekDayZoomFrame,
      weekSlide: vizTransitionPlan.weekSlideFrame,
      monthSlide: vizTransitionPlan.monthSlideFrame,
      weekMonthMorph: vizTransitionPlan.weekMonthMorphFrame,
      monthDayZoom: vizTransitionPlan.monthDayZoomFrame,
      monthFarMorph: vizTransitionPlan.monthFarMorphFrame,
      forceDayView,
      preferMonthView,
    });
  }, [
    draft.title,
    draft.startDate,
    draft.endDate,
    draft.isAllDay,
    draft.location,
    draft.sourceTimezone,
    draft.sourceTimeSummary,
    draft.alternateDates,
    selectedCalendar?.title,
    selectedCalendar?.color,
    existingEvents,
    scheduleStatus,
    vizTransitionPlan.dayFrame,
    vizTransitionPlan.weekDayZoomFrame,
    vizTransitionPlan.weekSlideFrame,
    vizTransitionPlan.monthSlideFrame,
    vizTransitionPlan.weekMonthMorphFrame,
    vizTransitionPlan.monthDayZoomFrame,
    vizTransitionPlan.monthFarMorphFrame,
    forceDayView,
    preferMonthView,
  ]);

  const handleChildDraftSync = useCallback((nextDraft: EventDraft) => {
    setDraft(nextDraft);
    inFlightTransitionRef.current = null;
    setActiveVizTransition(null);
  }, []);

  const handleReturnFromDayView = useCallback((returnedDaySnapshot: VizViewSnapshot) => {
    prevVizViewRef.current = returnedDaySnapshot;
    inFlightTransitionRef.current = null;
    setActiveVizTransition(null);
    setReturnEpoch((n) => n + 1);
  }, []);

  const canOpenDayView =
    !forceDayView && !draft.isAllDay && (viz.kind === "month" || viz.kind === "far" || viz.kind === "ambiguous");

  const dayViewTarget = (
    <ConfirmEventView
      initialDraft={draft}
      calendars={calendars}
      calendarError={calendarError}
      prefs={prefs}
      modelLabel={modelLabel}
      isRoot={false}
      forceDayView
      entryFromMonthVariant={viz.kind === "far" ? "far" : viz.kind === "month" ? "month" : undefined}
      initialSchedule={
        scheduleStatus === "ready"
          ? {
              windowStart: contextWindow.windowStart,
              windowEnd: contextWindow.windowEnd,
              events: existingEvents,
            }
          : undefined
      }
      onDraftSync={handleChildDraftSync}
      onReturnFromDayView={handleReturnFromDayView}
      onCalendarsReloaded={handleCalendarsSync}
      onPromptUpdated={onPromptUpdated}
    />
  );

  const editFormTarget = (
    <EditEventForm
      initialDraft={draft}
      calendars={calendars}
      calendarError={calendarError}
      prefs={prefs}
      modelLabel={modelLabel}
      onDraftChange={setDraft}
      onCalendarsReloaded={handleCalendarsSync}
    />
  );

  const refinePromptTarget = (
    <RefinePromptForm
      initialPrompt={draft.promptText}
      calendars={calendars}
      calendarError={calendarError}
      prefs={prefs}
      modelLabel={modelLabel}
      onParsed={applyNewDraft}
      onCalendarsReloaded={handleCalendarsSync}
    />
  );

  const summaryText = formatEventSummary(draft.startDate, draft.endDate, draft.isAllDay);
  const hasConflict = scheduleStatus === "ready" && viz.conflicts.overlappingTimed.length > 0;
  const currentDurationMinutes = draft.isAllDay
    ? null
    : Math.round((draft.endDate.getTime() - draft.startDate.getTime()) / 60_000);
  const primarySaveTitle = isBusy
    ? "Saving…"
    : hasConflict
      ? `Save Anyway (${selectedCalendar?.title ?? "Calendar"})`
      : selectedCalendar
        ? `Add to ${selectedCalendar.title}`
        : "Save Event";

  const currentKey = formatLocalDateOnly(draft.startDate);
  const prevAlt = draft.alternateDates
    .filter((k) => k < currentKey)
    .sort()
    .pop();
  const nextAlt = draft.alternateDates.filter((k) => k > currentKey).sort()[0];
  const isTimeVertical =
    !draft.isAllDay &&
    (viz.kind === "same-day" ||
      viz.kind === "week-timed" ||
      viz.kind === "conflict" ||
      viz.kind === "timezone" ||
      viz.kind === "overnight");

  const markdownParts = [`![Calendar preview](${viz.dataUri})`];
  if (calendarError) {
    markdownParts.push(`\n> **Calendar access needed:** ${calendarError} Press \`⌘⇧C\` to retry.`);
  } else if (!matchesInitialSchedule && scheduleError) {
    markdownParts.push(`\n> **Schedule unavailable:** Could not load nearby events to check for conflicts.`);
  }

  return (
    <Detail
      isLoading={isBusy || (!matchesInitialSchedule && isScheduleLoading)}
      markdown={markdownParts.join("\n")}
      metadata={
        <Detail.Metadata>
          <Detail.Metadata.Label title="When" text={summaryText} />

          <Detail.Metadata.TagList title="Calendar">
            {selectedCalendar ? (
              <Detail.Metadata.TagList.Item
                text={
                  selectedCalendar.source
                    ? `${selectedCalendar.title} (${selectedCalendar.source})`
                    : selectedCalendar.title
                }
                color={selectedCalendar.color || Color.Blue}
                onAction={
                  calendars.length > 1
                    ? () => {
                        const idx = calendars.findIndex((c) => c.id === draft.calendarId);
                        const next = calendars[(idx + 1) % calendars.length];
                        if (next) {
                          setDraft((prev) => ({ ...prev, calendarId: next.id }));
                          void saveDefaultCalendar(next).catch((err) => {
                            void showFailureToast(err, { title: "Failed to save default calendar" });
                          });
                        }
                      }
                    : undefined
                }
              />
            ) : (
              <Detail.Metadata.TagList.Item
                text="Pick Calendar (⌘L)"
                color={Color.Orange}
                onAction={() => push(editFormTarget)}
              />
            )}
          </Detail.Metadata.TagList>

          <Detail.Metadata.TagList title="Schedule">
            {scheduleStatus === "loading" ? (
              <Detail.Metadata.TagList.Item text="Checking schedule…" color={Color.SecondaryText} />
            ) : scheduleStatus === "error" ? (
              <Detail.Metadata.TagList.Item
                text="Schedule unavailable (Retry)"
                color={Color.Orange}
                onAction={() => {
                  if (calendarError) {
                    void reloadCalendars(true);
                  } else {
                    void revalidateSchedule();
                  }
                }}
              />
            ) : hasConflict ? (
              <>
                <Detail.Metadata.TagList.Item
                  text={`Overlaps ${viz.conflicts.overlappingTimed[0].event.title.slice(0, 18)} (${viz.conflicts.overlappingTimed[0].overlapMinutes}m)`}
                  color={Color.Orange}
                />
                {viz.conflicts.nextFreeStart && (
                  <Detail.Metadata.TagList.Item
                    text={`⌘S Snap ${formatTimeShort(viz.conflicts.nextFreeStart)}`}
                    color={Color.Green}
                    onAction={() => handleSnapToFreeSlot(viz.conflicts.nextFreeStart!)}
                  />
                )}
              </>
            ) : viz.conflicts.overlappingRangeCount > 0 ? (
              <Detail.Metadata.TagList.Item
                text={`${viz.conflicts.overlappingRangeCount} existing ${viz.conflicts.overlappingRangeCount === 1 ? "event" : "events"} in range`}
                color={Color.Yellow}
              />
            ) : viz.dayEventCount > 0 ? (
              <Detail.Metadata.TagList.Item
                text={`${viz.dayEventCount} other ${viz.dayEventCount === 1 ? "event" : "events"} that day`}
                color={Color.SecondaryText}
              />
            ) : (
              <Detail.Metadata.TagList.Item text="Clear · No conflicts" color={Color.Green} />
            )}
          </Detail.Metadata.TagList>

          {draft.sourceTimezone && draft.sourceTimeSummary && (
            <Detail.Metadata.Label title={`Original (${draft.sourceTimezone})`} text={draft.sourceTimeSummary} />
          )}

          {(draft.location.trim() || draft.alertValue !== "none" || draft.url.trim() || draft.notes.trim()) && (
            <Detail.Metadata.Separator />
          )}

          {draft.location.trim() && <Detail.Metadata.Label title="Location" text={draft.location.trim()} />}
          {draft.alertValue !== "none" && (
            <Detail.Metadata.Label title="Alert" text={formatAlertDisplay(draft.alertValue)} />
          )}
          {draft.url.trim() &&
            (isSafeHttpUrl(draft.url.trim()) ? (
              <Detail.Metadata.Link title="Link" target={draft.url.trim()} text={draft.url.trim()} />
            ) : (
              <Detail.Metadata.Label title="Link" text={draft.url.trim()} />
            ))}
          {draft.notes.trim() && <Detail.Metadata.Label title="Notes" text={draft.notes.trim()} />}

          <Detail.Metadata.Separator />
          <Detail.Metadata.TagList title="Quick Adjust">
            <Detail.Metadata.TagList.Item
              text={prevAlt ? `⌥← ${prevAlt.slice(5)}` : "⌥← −1d"}
              onAction={() => handleNudgeDays(-1)}
            />
            <Detail.Metadata.TagList.Item
              text={nextAlt ? `⌥→ ${nextAlt.slice(5)}` : "⌥→ +1d"}
              onAction={() => handleNudgeDays(1)}
            />
            {isTimeVertical ? (
              <>
                <Detail.Metadata.TagList.Item text="⌥↑ −30m" onAction={() => handleShiftMinutes(-30)} />
                <Detail.Metadata.TagList.Item text="⌥↓ +30m" onAction={() => handleShiftMinutes(30)} />
              </>
            ) : (
              <>
                <Detail.Metadata.TagList.Item text="⌥↑ −1wk" onAction={() => handleNudgeDays(-7)} />
                <Detail.Metadata.TagList.Item text="⌥↓ +1wk" onAction={() => handleNudgeDays(7)} />
              </>
            )}
            <Detail.Metadata.TagList.Item
              text={draft.isAllDay ? "⌘⇧A Timed" : "⌘⇧A All-Day"}
              onAction={handleToggleAllDay}
            />
            {canOpenDayView && (
              <Detail.Metadata.TagList.Item
                text="↵ Day View"
                color={hasConflict ? Color.Orange : Color.Green}
                onAction={() => push(dayViewTarget)}
              />
            )}
            <Detail.Metadata.TagList.Item text="⌘E Edit" color={Color.Blue} onAction={() => push(editFormTarget)} />
          </Detail.Metadata.TagList>
        </Detail.Metadata>
      }
      actions={
        <ActionPanel>
          <ActionPanel.Section title="Confirm">
            {canOpenDayView ? (
              <>
                <Action.Push title="Open Day View" icon={Icon.Clock} target={dayViewTarget} />
                <Action title={primarySaveTitle} icon={Icon.CheckCircle} onAction={() => void handleSave()} />
              </>
            ) : (
              <Action title={primarySaveTitle} icon={Icon.CheckCircle} onAction={() => void handleSave()} />
            )}
            {hasConflict && viz.conflicts.nextFreeStart && (
              <Action
                title={`Snap to Next Free Slot (${formatTimeShort(viz.conflicts.nextFreeStart)})`}
                icon={Icon.Clock}
                shortcut={{ modifiers: ["cmd"], key: "s" }}
                onAction={() => handleSnapToFreeSlot(viz.conflicts.nextFreeStart!)}
              />
            )}
            <Action.Push
              title="Edit All Details"
              icon={Icon.Pencil}
              shortcut={{ modifiers: ["cmd"], key: "e" }}
              target={editFormTarget}
            />
          </ActionPanel.Section>

          <ActionPanel.Section title="Adjust (Option + Arrows)">
            <Action
              title={prevAlt ? `Snap to Alternate Date (${prevAlt})` : "Move Earlier (−1 Day)"}
              icon={Icon.ArrowLeft}
              shortcut={{ modifiers: ["opt"], key: "arrowLeft" }}
              onAction={() => handleNudgeDays(-1)}
            />
            <Action
              title={nextAlt ? `Snap to Alternate Date (${nextAlt})` : "Move Later (+1 Day)"}
              icon={Icon.ArrowRight}
              shortcut={{ modifiers: ["opt"], key: "arrowRight" }}
              onAction={() => handleNudgeDays(1)}
            />
            {isTimeVertical ? (
              <>
                <Action
                  title="Shift Earlier (−30 Min)"
                  icon={Icon.ArrowUp}
                  shortcut={{ modifiers: ["opt"], key: "arrowUp" }}
                  onAction={() => handleShiftMinutes(-30)}
                />
                <Action
                  title="Shift Later (+30 Min)"
                  icon={Icon.ArrowDown}
                  shortcut={{ modifiers: ["opt"], key: "arrowDown" }}
                  onAction={() => handleShiftMinutes(30)}
                />
              </>
            ) : (
              <>
                <Action
                  title="Move Earlier (−1 Week)"
                  icon={Icon.ArrowUp}
                  shortcut={{ modifiers: ["opt"], key: "arrowUp" }}
                  onAction={() => handleNudgeDays(-7)}
                />
                <Action
                  title="Move Later (+1 Week)"
                  icon={Icon.ArrowDown}
                  shortcut={{ modifiers: ["opt"], key: "arrowDown" }}
                  onAction={() => handleNudgeDays(7)}
                />
              </>
            )}
          </ActionPanel.Section>

          <ActionPanel.Section title="Options">
            {!draft.isAllDay && (
              <ActionPanel.Submenu
                title="Change Duration"
                icon={Icon.Clock}
                shortcut={{ modifiers: ["cmd"], key: "d" }}
              >
                {QUICK_DURATIONS.map((d) => (
                  <Action
                    key={d.minutes}
                    title={d.label}
                    icon={currentDurationMinutes === d.minutes ? Icon.CheckCircle : Icon.Clock}
                    onAction={() => handleSetDurationMinutes(d.minutes)}
                  />
                ))}
              </ActionPanel.Submenu>
            )}
            <Action
              title={draft.isAllDay ? "Switch to Timed Event" : "Switch to All Day Event"}
              icon={Icon.Calendar}
              shortcut={{ modifiers: ["cmd", "shift"], key: "a" }}
              onAction={handleToggleAllDay}
            />
            {calendars.length > 0 && (
              <ActionPanel.Submenu title="Switch Calendar" icon={Icon.Tray} shortcut={{ modifiers: ["cmd"], key: "l" }}>
                {calendars.map((cal) => (
                  <Action
                    key={cal.id}
                    title={cal.source ? `${cal.title} (${cal.source})` : cal.title}
                    icon={{
                      source: cal.id === draft.calendarId ? Icon.CheckCircle : Icon.Dot,
                      tintColor: cal.color,
                    }}
                    onAction={async () => {
                      setDraft((prev) => ({ ...prev, calendarId: cal.id }));
                      try {
                        await saveDefaultCalendar(cal);
                      } catch (err) {
                        await showFailureToast(err, { title: "Failed to save default calendar" });
                      }
                    }}
                  />
                ))}
              </ActionPanel.Submenu>
            )}
            <ActionPanel.Submenu
              title="Change Alert"
              icon={Icon.Bell}
              shortcut={{ modifiers: ["cmd", "shift"], key: "l" }}
            >
              {alertOptions.map((opt) => (
                <Action
                  key={opt.value}
                  title={opt.title}
                  icon={opt.value === draft.alertValue ? Icon.CheckCircle : Icon.Bell}
                  onAction={() => setDraft((prev) => ({ ...prev, alertValue: opt.value }))}
                />
              ))}
            </ActionPanel.Submenu>
          </ActionPanel.Section>

          <ActionPanel.Section title="Prompt & Settings">
            {forceDayView && (
              <Action
                title="Back to Calendar View"
                icon={Icon.Calendar}
                shortcut={{ modifiers: ["cmd"], key: "b" }}
                onAction={pop}
              />
            )}
            {isRoot || forceDayView ? (
              <Action.Push
                title="Refine Prompt"
                icon={Icon.Message}
                shortcut={{ modifiers: ["cmd"], key: "r" }}
                target={refinePromptTarget}
              />
            ) : (
              <Action
                title="Refine Prompt"
                icon={Icon.Message}
                shortcut={{ modifiers: ["cmd"], key: "r" }}
                onAction={pop}
              />
            )}
            <Action
              title="Reparse Prompt"
              icon={Icon.ArrowClockwise}
              shortcut={{ modifiers: ["cmd", "shift"], key: "r" }}
              onAction={() => void handleReparse()}
            />
            <Action.Push
              title="Set Default Calendar"
              icon={Icon.Star}
              target={
                <DefaultCalendarPicker
                  onSelected={(cal) => {
                    if (cal) {
                      setDraft((prev) => ({ ...prev, calendarId: cal.id }));
                    }
                  }}
                />
              }
            />
            <Action
              title="Retry Calendar Access"
              icon={Icon.Calendar}
              shortcut={{ modifiers: ["cmd", "shift"], key: "c" }}
              onAction={() => void reloadCalendars(true)}
            />
            <Action
              title="Open Extension Preferences"
              icon={Icon.Gear}
              shortcut={{ modifiers: ["cmd", "shift"], key: "," }}
              onAction={openExtensionPreferences}
            />
          </ActionPanel.Section>
        </ActionPanel>
      }
    />
  );
}

// =========================================================================
// ROOT COMPONENT: EVENT WORKFLOW ENTRY POINT
// =========================================================================
interface EventWorkflowProps {
  initialPrompt?: string;
  autoGrabSelection?: boolean;
}

export function EventWorkflow({ initialPrompt, autoGrabSelection = false }: EventWorkflowProps) {
  const { push } = useNavigation();
  const prefs = getPreferenceValues<Preferences>();
  const provider = prefs.provider ?? "openai";
  const modelLabel = `${provider} · ${getEffectiveModel(prefs)}`;

  const startsInBootstrapParse = Boolean(initialPrompt?.trim() || autoGrabSelection);
  const [rootMode, setRootMode] = useState<"prompt" | "loading" | "confirm">(
    startsInBootstrapParse ? "loading" : "prompt",
  );
  const [rootDraft, setRootDraft] = useState<EventDraft | null>(null);
  const [promptText, setPromptText] = useState<string>(initialPrompt?.trim() ?? "");
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [calendars, setCalendars] = useState<CalendarInfo[]>([]);
  const [calendarError, setCalendarError] = useState<string | null>(null);

  const calendarsRef = useRef<CalendarInfo[]>([]);
  const calendarErrorRef = useRef<string | null>(null);
  const didBootstrapRef = useRef<boolean>(false);
  const parseRequestIdRef = useRef<number>(0);
  const activeAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      activeAbortRef.current?.abort();
    };
  }, []);

  const syncCalendars = useCallback((loaded: CalendarInfo[], err: string | null) => {
    calendarsRef.current = loaded;
    calendarErrorRef.current = err;
    setCalendars(loaded);
    setCalendarError(err);
  }, []);

  const reloadCalendars = useCallback(
    async (showSuccessToast = false): Promise<CalendarInfo[]> => {
      try {
        const loaded = await listCalendars();
        syncCalendars(loaded, null);
        if (showSuccessToast) {
          await showToast({
            style: Toast.Style.Success,
            title: `Loaded ${loaded.length} ${loaded.length === 1 ? "calendar" : "calendars"}`,
          });
        }
        return loaded;
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        const isTimeout = err instanceof EventKitError && err.code === "PERMISSION_TIMEOUT";
        syncCalendars(calendarsRef.current, msg);
        await showFailureToast(err, {
          title: isTimeout ? "Calendar permission timed out" : "Calendar access needed",
        });
        return calendarsRef.current;
      }
    },
    [syncCalendars],
  );

  const parseAndOpenPreview = useCallback(
    async (textToParse: string, availableCalendars?: CalendarInfo[], renderAsRoot = false) => {
      const cleaned = textToParse.trim();
      if (!cleaned) {
        await showToast({
          style: Toast.Style.Failure,
          title: "Enter an event description first",
        });
        setRootMode("prompt");
        return;
      }

      activeAbortRef.current?.abort();
      const controller = new AbortController();
      activeAbortRef.current = controller;
      const reqId = ++parseRequestIdRef.current;

      setPromptText(cleaned);
      setIsLoading(true);
      const toast = await showToast({
        style: Toast.Style.Animated,
        title: "Parsing event…",
        message: modelLabel,
      });

      try {
        const cals = availableCalendars ?? calendarsRef.current;
        const parsed = await parseNaturalLanguageEvent(cleaned, prefs, cals, new Date(), controller.signal);

        if (reqId !== parseRequestIdRef.current || controller.signal.aborted) {
          return;
        }

        const draft = await buildDraftFromParsed(parsed, cleaned, cals);
        toast.style = Toast.Style.Success;
        toast.title = "Ready to confirm";
        toast.message = "↵ Save · ⌥Arrows Adjust · ⌘E Edit";

        if (renderAsRoot) {
          setRootDraft(draft);
          setRootMode("confirm");
        } else {
          push(
            <ConfirmEventView
              initialDraft={draft}
              calendars={cals}
              calendarError={calendarErrorRef.current}
              prefs={prefs}
              modelLabel={modelLabel}
              isRoot={false}
              onCalendarsReloaded={syncCalendars}
              onPromptUpdated={setPromptText}
            />,
          );
        }
      } catch (err) {
        if (reqId !== parseRequestIdRef.current || controller.signal.aborted) {
          return;
        }

        const message = err instanceof Error ? err.message : String(err);
        toast.style = Toast.Style.Failure;
        toast.title = "Failed to parse event";
        toast.message = message;
        if (message.toLowerCase().includes("api key")) {
          toast.primaryAction = {
            title: "Open Preferences",
            onAction: () => openExtensionPreferences(),
          };
        }
        setRootMode("prompt");
      } finally {
        if (reqId === parseRequestIdRef.current) {
          setIsLoading(false);
        }
      }
    },
    [modelLabel, prefs, push, syncCalendars],
  );

  useEffect(() => {
    if (didBootstrapRef.current) return;
    didBootstrapRef.current = true;

    async function bootstrap() {
      setIsLoading(true);
      const loadedCalendars = await reloadCalendars(false);

      if (initialPrompt?.trim()) {
        await parseAndOpenPreview(initialPrompt.trim(), loadedCalendars, true);
        return;
      }

      if (autoGrabSelection) {
        let selectedText = "";
        try {
          selectedText = (await getSelectedText()).trim();
        } catch {
          // Selection read failed or nothing selected
        }

        if (selectedText) {
          await parseAndOpenPreview(selectedText, loadedCalendars, true);
          return;
        }

        // Privacy safeguard: never auto-upload clipboard contents to an external LLM.
        let clipText = "";
        try {
          clipText = ((await Clipboard.readText()) ?? "").trim();
        } catch {
          // Clipboard empty or unreadable
        }

        if (clipText) {
          setPromptText(clipText);
        }
        setRootMode("prompt");
        setIsLoading(false);
        await showToast({
          style: Toast.Style.Animated,
          title: clipText ? "No text selected — clipboard loaded" : "No text selected",
          message: clipText
            ? "Review the text below and press ⌘↵ to parse."
            : "Type or paste your event details below.",
        });
        return;
      }

      setIsLoading(false);
    }

    void bootstrap();
  }, [autoGrabSelection, initialPrompt, parseAndOpenPreview, reloadCalendars]);

  const handleLoadClipboard = async () => {
    const clip = ((await Clipboard.readText()) ?? "").trim();
    if (!clip) {
      await showToast({ style: Toast.Style.Failure, title: "Clipboard is empty" });
      return;
    }
    await parseAndOpenPreview(clip);
  };

  const handleLoadSelection = async () => {
    try {
      const sel = (await getSelectedText()).trim();
      if (!sel) {
        await showToast({ style: Toast.Style.Failure, title: "No text selected" });
        return;
      }
      await parseAndOpenPreview(sel);
    } catch (err) {
      await showFailureToast(err, { title: "Could not read selected text" });
    }
  };

  if (rootMode === "confirm" && rootDraft) {
    return (
      <ConfirmEventView
        initialDraft={rootDraft}
        calendars={calendars}
        calendarError={calendarError}
        prefs={prefs}
        modelLabel={modelLabel}
        isRoot={true}
        onCalendarsReloaded={syncCalendars}
        onPromptUpdated={setPromptText}
      />
    );
  }

  if (rootMode === "loading") {
    return (
      <Detail
        isLoading={true}
        markdown={`### Parsing event…\n\n> ${promptText || "Reading selected text…"}\n\n*Model: ${modelLabel}*`}
        actions={
          <ActionPanel>
            <Action
              title="Edit Prompt"
              icon={Icon.Pencil}
              shortcut={{ modifiers: ["cmd"], key: "r" }}
              onAction={() => {
                activeAbortRef.current?.abort();
                setRootMode("prompt");
              }}
            />
            <Action
              title="Open Extension Preferences"
              icon={Icon.Gear}
              shortcut={{ modifiers: ["cmd", "shift"], key: "," }}
              onAction={openExtensionPreferences}
            />
          </ActionPanel>
        }
      />
    );
  }

  return (
    <Form
      isLoading={isLoading}
      actions={
        <ActionPanel>
          <Action.SubmitForm
            title="Parse with AI"
            icon={Icon.Stars}
            onSubmit={() => void parseAndOpenPreview(promptText)}
          />
          <Action
            title="Paste & Parse Clipboard"
            icon={Icon.Clipboard}
            shortcut={{ modifiers: ["cmd", "shift"], key: "v" }}
            onAction={() => void handleLoadClipboard()}
          />
          <Action
            title="Parse Selected Text"
            icon={Icon.Text}
            shortcut={{ modifiers: ["cmd", "shift"], key: "s" }}
            onAction={() => void handleLoadSelection()}
          />
          <Action.Push title="Set Default Calendar" icon={Icon.Star} target={<DefaultCalendarPicker />} />
          <Action
            title="Retry Calendar Access"
            icon={Icon.ArrowClockwise}
            shortcut={{ modifiers: ["cmd", "shift"], key: "c" }}
            onAction={() => void reloadCalendars(true)}
          />
          <Action
            title="Open Extension Preferences"
            icon={Icon.Gear}
            shortcut={{ modifiers: ["cmd", "shift"], key: "," }}
            onAction={openExtensionPreferences}
          />
        </ActionPanel>
      }
    >
      <Form.TextArea
        id="prompt"
        title="Natural Language"
        placeholder="e.g. Dinner with Sam next Thursday 7pm at Nopa remind me 30m before — or paste an email / Slack message"
        value={promptText}
        onChange={setPromptText}
        autoFocus
      />
      <Form.Description
        title="Model"
        text={`${modelLabel} · Writes to macOS Calendar (two-way synced with Google Calendar)`}
      />
      {calendarError && <Form.Description title="Calendar Status" text={`${calendarError} (Press ⌘⇧C to retry.)`} />}
    </Form>
  );
}
