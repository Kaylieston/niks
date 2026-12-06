export const ACCOUNT_CHANGE_KEY = "niks-account-change";

export function announceAccountChange() {
  try {
    localStorage.setItem(ACCOUNT_CHANGE_KEY, crypto.randomUUID());
  } catch { /* Focus and page restore still revalidate the session. */ }
}
