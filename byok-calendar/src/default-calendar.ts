import { LocalStorage } from "@raycast/api";

const SAVED_DEFAULT_CALENDAR_KEY = "byok-calendar.default-calendar.v1";

interface SavedDefaultCalendarRecord {
  calendarId: string | null;
  prefsSnapshot: string;
}

export interface EffectiveDefaultCalendar {
  savedCalendarId: string | null;
  prefsDefaultCalendar?: string;
}

/**
 * Resolves the active default calendar override across:
 * 1. An explicit calendar chosen via "Set Default Calendar" (persisted in LocalStorage),
 *    unless the user subsequently edited the "Default Calendar Name" text field in Preferences.
 * 2. The "Default Calendar Name" text field in Raycast Preferences.
 * 3. macOS System Default (when neither is set or when the user explicitly reset to system default).
 */
export async function getEffectiveDefaultCalendar(prefsDefaultCalendar?: string): Promise<EffectiveDefaultCalendar> {
  const normalizedPref = prefsDefaultCalendar?.trim() ?? "";
  try {
    const raw = await LocalStorage.getItem<string>(SAVED_DEFAULT_CALENDAR_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<SavedDefaultCalendarRecord>;
      if (typeof parsed.prefsSnapshot === "string" && parsed.prefsSnapshot === normalizedPref) {
        if (parsed.calendarId === null) {
          return { savedCalendarId: null, prefsDefaultCalendar: undefined };
        }
        if (typeof parsed.calendarId === "string" && parsed.calendarId.trim().length > 0) {
          return {
            savedCalendarId: parsed.calendarId,
            prefsDefaultCalendar: normalizedPref || undefined,
          };
        }
      }
    }
  } catch {
    // Ignore malformed LocalStorage entry and fall back to preference / macOS system default
  }

  return {
    savedCalendarId: null,
    prefsDefaultCalendar: normalizedPref || undefined,
  };
}

export async function saveDefaultCalendarId(calendarId: string | null, prefsDefaultCalendar?: string): Promise<void> {
  const record: SavedDefaultCalendarRecord = {
    calendarId,
    prefsSnapshot: prefsDefaultCalendar?.trim() ?? "",
  };
  await LocalStorage.setItem(SAVED_DEFAULT_CALENDAR_KEY, JSON.stringify(record));
}
