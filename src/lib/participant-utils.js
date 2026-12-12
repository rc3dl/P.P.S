export const STUDENT_GROUPS = Object.freeze([
  "A", "B", "C", "D", "E", "F", "G", "H", "I", "J", "K", "L", "M",
  "N", "Ñ", "O", "P", "Q", "R", "S", "T", "U", "V", "W", "X", "Y",
]);

export const GROUP_INDEX = new Map(STUDENT_GROUPS.map((group, index) => [group, index]));
export const GROUP_SET = new Set(STUDENT_GROUPS);

const SPANISH_COLLATOR = new Intl.Collator("es-PA", {
  usage: "sort",
  sensitivity: "base",
  numeric: true,
});

export function normaliseGroup(value) {
  const raw = String(value ?? "").trim().toLocaleUpperCase("es");
  const match = raw.match(/^(?:12\s*[°º]?\s*)?([A-YÑ])$/u);
  const group = match?.[1] ?? raw;
  return GROUP_SET.has(group) ? group : "";
}

export function participantFullName(row) {
  return [
    row?.first_name,
    row?.second_name,
    row?.last_name,
    row?.second_last_name,
  ]
    .map((value) => String(value ?? "").trim())
    .filter(Boolean)
    .join(" ");
}

function compareText(left, right) {
  return SPANISH_COLLATOR.compare(String(left ?? "").trim(), String(right ?? "").trim());
}

export function compareParticipants(left, right) {
  const leftGroup = normaliseGroup(left?.group_name);
  const rightGroup = normaliseGroup(right?.group_name);
  const leftIndex = leftGroup ? GROUP_INDEX.get(leftGroup) : Number.MAX_SAFE_INTEGER;
  const rightIndex = rightGroup ? GROUP_INDEX.get(rightGroup) : Number.MAX_SAFE_INTEGER;

  if (leftIndex !== rightIndex) return leftIndex - rightIndex;

  const nameOrder = compareText(participantFullName(left), participantFullName(right));
  if (nameOrder !== 0) return nameOrder;

  const surnameOrder = compareText(
    [left?.last_name, left?.second_last_name].filter(Boolean).join(" "),
    [right?.last_name, right?.second_last_name].filter(Boolean).join(" "),
  );
  if (surnameOrder !== 0) return surnameOrder;

  return compareText(left?.id, right?.id);
}

export function academicYearFromLegacyGroup(value) {
  const raw = String(value ?? "").trim().toLocaleUpperCase("es");
  return /^12\\s*[°º]?\\s*(?:[A-YÑ])?$/u.test(raw) ? "12°" : "";
}

export function normaliseAcademicYear(value) {
  const raw = String(value ?? "").trim().replace(/\s+/g, " ");
  if (!raw) return "";
  if (/^12(?:\s*[°º])?$/iu.test(raw)) return "12°";
  return raw;
}
