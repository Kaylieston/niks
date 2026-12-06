import type { PersonalLetter } from "../lib/types";

function fixture(day: number): PersonalLetter {
  return {
    day,
    titleVi: "Fixture title VI",
    titleEn: "Fixture title EN",
    sealLabelVi: "Fixture seal VI",
    sealLabelEn: "Fixture seal EN",
    bodyVi: ["Synthetic private letter VI " + day],
    bodyEn: ["Synthetic private letter EN " + day],
    signOffVi: "Fixture sign-off VI",
    signOffEn: "Fixture sign-off EN",
  };
}

export const TEST_LETTERS = { 24: fixture(24), 25: fixture(25) };
