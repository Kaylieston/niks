/**
 * =========================================================================
 * PERSONAL CHRISTMAS LETTERS FOR KAYLIE (Dec 24 & Dec 25)
 * =========================================================================
 * EDIT BEFORE MERGING:
 * Replace the placeholder paragraphs and sign-off below with your own words!
 * Both Vietnamese (Vi) and English (En) versions are supported; Niks displays
 * whichever language Kaylie currently has selected.
 * =========================================================================
 */

import type { AppUser, PersonalLetter } from "./types";

export const ADVENT_LETTERS: Record<number, PersonalLetter> = {
  24: {
    day: 24,
    sealLabelVi: "Chạm dấu sáp đỏ để mở thư Đêm Giáng Sinh",
    sealLabelEn: "Tap the crimson wax seal for your Christmas Eve letter",
    titleVi: "Gửi Kaylie đêm Giáng Sinh ✨",
    titleEn: "For Kaylie on Christmas Eve ✨",
    bodyVi: [
      "[Lời nhắn riêng của bạn cho Đêm Giáng Sinh — chỉnh sửa trong lib/advent-letters.ts]",
      "Cảm ơn em vì một năm thật ấm áp và dịu dàng. Đêm nay trời se lạnh, chúc em thật nhiều bình an và nụ cười rạng rỡ trong ánh đèn Giáng Sinh.",
    ],
    bodyEn: [
      "[Your personal Christmas Eve note — edit in lib/advent-letters.ts]",
      "Thank you for filling this year with so much warmth and grace. Wishing you the coziest, most peaceful Holy Night under the Christmas lights.",
    ],
    signOffVi: "Thương gửi em, ❤️",
    signOffEn: "With all my love, ❤️",
  },
  25: {
    day: 25,
    sealLabelVi: "Chạm dấu sáp vàng để mở thư Ngày Giáng Sinh",
    sealLabelEn: "Tap the golden wax seal for your Christmas Day letter",
    titleVi: "Giáng Sinh An Lành, Kaylie 🎄⭐",
    titleEn: "Merry Christmas, Kaylie 🎄⭐",
    bodyVi: [
      "[Bức thư Giáng Sinh đặc biệt của bạn — chỉnh sửa trong lib/advent-letters.ts]",
      "Cầu chúc Chúa luôn ban thật nhiều bình an, niềm vui và phước lành trên em hôm nay và suốt năm mới. Em là món quà tuyệt vời nhất của mùa Giáng Sinh này.",
    ],
    bodyEn: [
      "[Your special Christmas Day letter — edit in lib/advent-letters.ts]",
      "Praying that God fills your heart with deep peace, joy, and abundant blessings today and all year through. You are the brightest gift of this Christmas.",
    ],
    signOffVi: "Mãi yêu thương, ✨",
    signOffEn: "Always yours, ✨",
  },
};

/** Resolve permissions from the authenticated session before serializing state. */
export function privateStateFor(user: AppUser, kaylieId = process.env.KAYLIE_USER_ID) {
  return {
    canMigrateLegacyPhotos: user.role === "admin" && Boolean(kaylieId) && user.id === kaylieId,
    ...(user.role === "admin" ? { personalLetters: ADVENT_LETTERS } : {}),
  };
}
