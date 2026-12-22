import { utcOffsetLabel } from "./training/time";

/** Major cities in a zone named after another city, so typing them finds the zone. */
export const MAJOR_CITIES: Record<string, string> = {
  "America/New_York": "Miami, Washington DC, Boston, Atlanta, Port Canaveral",
  "America/Chicago": "Dallas, Houston, New Orleans, Galveston",
  "America/Denver": "Salt Lake City",
  "America/Los_Angeles": "San Francisco, Seattle, Las Vegas, Long Beach",
  "America/Sao_Paulo": "Rio de Janeiro",
  "Europe/London": "Manchester, Southampton, Dover",
  "Europe/Paris": "Marseille",
  "Europe/Berlin": "Frankfurt, Munich, Hamburg",
  "Europe/Rome": "Milan, Genoa, Civitavecchia",
  "Europe/Madrid": "Barcelona",
  "Europe/Zurich": "Geneva",
  "Asia/Jerusalem": "Tel Aviv",
  "Asia/Dubai": "Abu Dhabi",
  "Asia/Kolkata": "Delhi, Mumbai, Bangalore",
  "Asia/Karachi": "Lahore",
  "Asia/Shanghai": "Beijing, Shenzhen, Guangzhou",
  "Asia/Ho_Chi_Minh": "Saigon",
  "Australia/Sydney": "Canberra",
  "Pacific/Auckland": "Wellington",
};

/** Zones the runtime lists under an old name (its ICU data), shown under today's name. */
export const RENAMED: Record<string, string> = {
  "Asia/Calcutta": "Asia/Kolkata",
  "Asia/Saigon": "Asia/Ho_Chi_Minh",
  "Asia/Katmandu": "Asia/Kathmandu",
  "Asia/Rangoon": "Asia/Yangon",
  "Europe/Kiev": "Europe/Kyiv",
  "America/Godthab": "America/Nuuk",
  "Atlantic/Faeroe": "Atlantic/Faroe",
};

export type TimeZoneOption = { value: string; label: string; offsetMinutes: number };

/** Minutes ahead of UTC at a moment, from "UTC+5:30" style labels. */
function offsetMinutes(label: string): number {
  const match = label.match(/UTC([+-])(\d+)(?::(\d+))?/);
  if (!match) return 0;
  const minutes = Number(match[2]) * 60 + Number(match[3] ?? 0);
  return match[1] === "-" ? -minutes : minutes;
}

/** "America/Argentina/Buenos_Aires" -> "Buenos Aires". */
const cityOf = (zone: string) => (zone.split("/").pop() ?? zone).replaceAll("_", " ");

/**
 * Every time zone the system knows, for a dropdown: "(UTC-5) New York, Miami, ... · America/New_York",
 * west to east, then by city. Offsets are for `at` (they change with daylight saving).
 */
export function timeZoneOptions(at: Date): TimeZoneOption[] {
  const zones = Intl.supportedValuesOf("timeZone").map((zone) => RENAMED[zone] ?? zone);
  if (!zones.includes("UTC")) zones.push("UTC");
  return zones
    .map((zone) => {
      const offset = utcOffsetLabel(zone, at);
      const cities = [cityOf(zone), MAJOR_CITIES[zone]].filter(Boolean).join(", ");
      return { value: zone, label: `(${offset}) ${cities} · ${zone}`, offsetMinutes: offsetMinutes(offset) };
    })
    .sort((a, b) => a.offsetMinutes - b.offsetMinutes || a.label.localeCompare(b.label));
}
