/**
 * Shared text normalization for Skill routing and its tests.
 * NFD + Unicode Mark removal makes composed and decomposed accents equivalent.
 */
export function normalizeSkillText(value) {
  return String(value)
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .trim()
    .replace(/\s+/gu, " ");
}
