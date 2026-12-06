import "server-only";
import type { AppUser } from "./types";
import { privateStateFor } from "./advent-letters";

export function loadPrivateState(user: AppUser) {
  return privateStateFor(user, process.env.KAYLIE_USER_ID, process.env.NIKS_PRIVATE_LETTERS);
}
