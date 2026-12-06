import type { Scope, ProductStatus } from "./defaults";
import type { SkinProfile } from "./profile";

export type PersonalLetter = {
  day: number;
  sealLabelVi: string;
  sealLabelEn: string;
  titleVi: string;
  titleEn: string;
  bodyVi: string[];
  bodyEn: string[];
  signOffVi: string;
  signOffEn: string;
};

export type AppUser = {
  id: string;
  name: string;
  email: string;
  role: string;
};
export type Product = {
  id: string; scope: Scope; group: string; name: string; note: string; status: ProductStatus;
  openedAt: string; paoMonths: number; ingredients: string;
};
export type Step = { p: string; n: string };
export type Day = { short: string; full: string; focus: string; sections: { key: string; steps: Step[] }[] };
export type StreakCarry = { checksFrom: string; days: number };

export type State = {
  user: AppUser;
  personalLetters?: Partial<Record<number, PersonalLetter>>;
  canMigrateLegacyPhotos?: boolean;
  settings: { cycleStart: string; skinProfile: SkinProfile | null; adventOpened?: Record<string, number[]> };
  products: Product[];
  routines: Record<Scope, Record<"A" | "B", Day[]>>;
  checks: Record<string, Record<string, boolean>>;
  streakCarry?: StreakCarry | null;
  moods: Record<string, { mood: string; note: string }>;
  skin: Record<string, { tags: string[]; note: string }>;
};
export type BootstrapResponse = { state: State; before: string; checksFrom: string; streakCarry: number };
export type Mutate = (
  label: string,
  fn: () => Promise<StateUpdate>,
  options?: { affectsStreak?: boolean },
) => Promise<boolean>;

export type HistoryData = Pick<State, "checks" | "moods" | "skin">;
export type StateUpdate = (state: State) => State;
