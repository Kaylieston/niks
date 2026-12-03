import type { Scope } from "@/lib/defaults";
import type { Day, HistoryData, Product, State, StateUpdate, Step } from "@/lib/types";
import { useAccountApi } from "./ui";

type DayId = { scope: Scope; week: "A" | "B"; dayIndex: number };
function updateDay({ scope, week, dayIndex }: DayId, update: (day: Day) => Day): StateUpdate {
  return (state) => {
    const weeks = state.routines[scope];
    const days = weeks[week].map((day, i) => i === dayIndex ? update(day) : day);
    return { ...state, routines: { ...state.routines, [scope]: { ...weeks, [week]: days } } };
  };
}

export function useStateActions() {
  const api = useAccountApi();

  async function saveSettings(fields: Partial<State["settings"]>): Promise<StateUpdate> {
    await api("/api/settings", "PUT", fields);
    return (state) => ({ ...state, settings: { ...state.settings, ...fields } });
  }

  async function saveProduct(fields: Partial<Product>, id?: string): Promise<StateUpdate> {
    const product: Product = await api(id ? `/api/products/${id}` : "/api/products", id ? "PATCH" : "POST", fields);
    return (state) => ({
      ...state,
      products: id ? state.products.map((p) => p.id === id ? product : p) : [...state.products, product],
    });
  }

  async function deleteProduct(id: string): Promise<StateUpdate> {
    await api(`/api/products/${id}`, "DELETE");
    return (state) => {
      const routines = structuredClone(state.routines);
      for (const weeks of Object.values(routines)) for (const days of Object.values(weeks)) {
        for (const day of days) for (const section of day.sections) section.steps = section.steps.filter((s) => s.p !== id);
      }
      const checks = Object.fromEntries(Object.entries(state.checks).flatMap(([date, entries]) => {
        const remaining = Object.entries(entries).filter(([key]) => !key.endsWith(`:${id}`));
        return remaining.length ? [[date, Object.fromEntries(remaining)]] : [];
      }));
      return { ...state, products: state.products.filter((p) => p.id !== id), routines, checks };
    };
  }

  async function saveFocus(body: DayId & { focus: string }) {
    await api("/api/routine/day", "PATCH", body);
    return updateDay(body, (day) => ({ ...day, focus: body.focus }));
  }

  async function saveSection(body: DayId & { key: string; steps: Step[] }) {
    await api("/api/routine/section", "PUT", body);
    return updateDay(body, (day) => ({
      ...day, sections: day.sections.map((section) => section.key === body.key ? { ...section, steps: body.steps } : section),
    }));
  }

  async function copyWeek(body: { scope: Scope; from: "A" | "B"; to: "A" | "B" }): Promise<StateUpdate> {
    await api("/api/routine/copy", "POST", body);
    return (state) => {
      const weeks = state.routines[body.scope];
      const days = weeks[body.to].map((day, i) => {
        const source = weeks[body.from][i];
        return source ? { ...day, focus: source.focus, sections: source.sections } : day;
      });
      return { ...state, routines: { ...state.routines, [body.scope]: { ...weeks, [body.to]: days } } };
    };
  }

  async function saveMood(body: { date: string; mood: string; note: string }): Promise<StateUpdate> {
    const entry = await api("/api/mood", "PUT", body);
    return (state) => ({ ...state, moods: { ...state.moods, [body.date]: { mood: entry.mood, note: entry.note } } });
  }

  async function saveSkin(body: { date: string; tags: string[]; note: string }): Promise<StateUpdate> {
    const entry = await api("/api/skin", "PUT", body);
    return (state) => ({
      ...state, skin: { ...state.skin, [body.date]: { tags: entry.tags ? entry.tags.split(",") : [], note: entry.note } },
    });
  }

  async function deleteLog(kind: "mood" | "skin", date: string): Promise<StateUpdate> {
    await api(`/api/${kind}?date=${date}`, "DELETE");
    // A legacy mood can reveal a skin entry after deletion of its modern override.
    const day: HistoryData = await api(`/api/history?day=${date}`, "GET");
    return (state) => {
      const moods = { ...state.moods };
      const skin = { ...state.skin };
      delete moods[date];
      delete skin[date];
      return { ...state, moods: { ...moods, ...day.moods }, skin: { ...skin, ...day.skin } };
    };
  }

  return { saveSettings, saveProduct, deleteProduct, saveFocus, saveSection, copyWeek, saveMood, saveSkin, deleteLog };
}
