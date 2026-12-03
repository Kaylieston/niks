import type { AppUser, PersonalLetter } from "./types";

const textFields = ["sealLabelVi", "sealLabelEn", "titleVi", "titleEn", "signOffVi", "signOffEn"] as const;

function isLetter(value: unknown, day: number): value is PersonalLetter {
  if (!value || typeof value !== "object") return false;
  const letter = value as Record<string, unknown>;
  return letter.day === day &&
    textFields.every((field) => typeof letter[field] === "string" && letter[field].length <= 240) &&
    ["bodyVi", "bodyEn"].every((field) => {
      const paragraphs = letter[field];
      return Array.isArray(paragraphs) && paragraphs.length > 0 && paragraphs.length <= 20 &&
        paragraphs.every((text) => typeof text === "string" && text.length <= 2000);
    });
}

export function privateStateFor(user: AppUser, recipientId: string | undefined, lettersJson: string | undefined) {
  const permitted = user.role === "admin" && Boolean(recipientId) && user.id === recipientId;
  const state: { canMigrateLegacyPhotos: boolean; personalLetters?: Record<number, PersonalLetter> } = {
    canMigrateLegacyPhotos: permitted,
  };
  if (!permitted || !lettersJson) return state;

  try {
    const letters = JSON.parse(lettersJson);
    if (isLetter(letters?.[24], 24) && isLetter(letters?.[25], 25)) {
      state.personalLetters = { 24: letters[24], 25: letters[25] };
    }
  } catch { /* Invalid private configuration leaves letters disabled. */ }
  return state;
}
