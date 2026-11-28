/** Logic trạng thái và lời chào của mèo Niks (bao gồm lời chúc mùa Giáng sinh). */

export type CatMood = "happy" | "sleepy" | "cheer" | "idle" | "nudge";
export type MascotSay = { mood: CatMood; vi: string; en: string };
export const MILESTONES = [3, 7, 14, 21, 30, 50, 75, 100, 150, 200, 365];

/** Mèo đang ở trạng thái nào và nói gì */
export function mascotSays({
  hour,
  streak,
  todayRatio,
  sectionDone,
  yesterdayMissed,
  celebrate,
  festive = false,
}: {
  hour: number;
  streak: number;
  todayRatio: number;
  sectionDone: boolean;
  yesterdayMissed: boolean;
  celebrate?: boolean;
  festive?: boolean;
}): MascotSay {
  const milestone = todayRatio >= 0.8 && MILESTONES.includes(streak);

  if (celebrate || milestone) {
    if (festive) {
      return milestone
        ? {
            mood: "cheer",
            vi: `Mốc ${streak} ngày mùa Giáng sinh! Niks tặng bạn một ngôi sao vàng 🎄✨`,
            en: `${streak} festive days in a row! Niks has a gold star for you 🎄✨`,
          }
        : {
            mood: "cheer",
            vi: "Xong routine rồi! Quà Giáng sinh tuyệt nhất là làn da căng bóng ✨🎁",
            en: "Routine complete! Glowing skin is the sweetest Christmas gift ✨🎁",
          };
    }
    return milestone
      ? { mood: "cheer", vi: `Mốc ${streak} ngày liên tiếp! Niks tự hào về bạn lắm 🎉`, en: `${streak} days in a row! Niks is so proud of you 🎉` }
      : { mood: "cheer", vi: "Xong routine rồi! Da cảm ơn bạn đó ✨", en: "Routine done! Your skin says thank you ✨" };
  }

  if (hour >= 22 || hour < 5) {
    if (festive) {
      return sectionDone
        ? { mood: "sleepy", vi: "Đêm đông ấm áp, da đã được chăm xong. Ngủ ngon nha… ❄️🌙", en: "Cozy winter night, skin all cared for. Sweet dreams… ❄️🌙" }
        : { mood: "sleepy", vi: "Đêm Noel khuya rồi… rửa mặt + khoá ẩm dày rồi ngủ sớm nhé 🕯️", en: "Late Christmas night… just cleanse + seal in moisture and rest 🕯️" };
    }
    return sectionDone
      ? { mood: "sleepy", vi: "Da đã được chăm xong. Ngủ ngon nha…", en: "Skin's all cared for. Sweet dreams…" }
      : { mood: "sleepy", vi: "Khuya rồi… rửa mặt + dưỡng ẩm thôi cũng được nè.", en: "It's late… just cleanse + moisturise tonight." };
  }

  if (sectionDone) {
    if (festive) {
      return {
        mood: "happy",
        vi: streak > 1 ? `Giáng sinh an lành! Chuỗi ${streak} ngày vẫn lung linh 🎄✨` : "Xong rồi nè! Da rạng rỡ đón lễ hội thôi ✨🎄",
        en: streak > 1 ? `Merry & glowing! Your ${streak}-day streak shines bright 🎄✨` : "All done! Ready to glow this holiday season ✨🎄",
      };
    }
    return { mood: "happy", vi: streak > 1 ? `Tuyệt! Chuỗi ${streak} ngày vẫn giữ vững.` : "Tuyệt vời, xong rồi đó!", en: streak > 1 ? `Yay! Your ${streak}-day streak lives on.` : "Yay, all done!" };
  }

  if (streak > 0) {
    const next = MILESTONES.find((m) => m > streak) ?? streak + 1;
    if (festive) {
      return {
        mood: "idle",
        vi: `Còn ${next - streak} ngày nữa là thắp sáng mốc ${next} ngày mùa Noel! 🎄`,
        en: `${next - streak} more day${next - streak > 1 ? "s" : ""} to light up your ${next}-day holiday milestone! 🎄`,
      };
    }
    return { mood: "idle", vi: `Còn ${next - streak} ngày nữa là tới mốc ${next} ngày. Cố lên!`, en: `${next - streak} more day${next - streak > 1 ? "s" : ""} to your ${next}-day milestone!` };
  }

  if (yesterdayMissed) {
    if (festive) {
      return {
        mood: "nudge",
        vi: "Hôm qua bận đón lễ hả? Không sao, cùng Niks chăm da ấm áp hôm nay nhé 🧣",
        en: "Busy with holiday plans yesterday? No worries—let's cozy up your skin today 🧣",
      };
    }
    return { mood: "nudge", vi: "Hôm qua lỡ mất rồi, không sao! Bắt đầu lại từ hôm nay nhé.", en: "Missed yesterday? No worries, start fresh today." };
  }

  if (festive) {
    return {
      mood: "idle",
      vi: hour < 12 ? "Chào sáng mùa đông! Cấp ẩm thật kỹ cùng Niks nhé ❄️✨" : "Giáng sinh an lành! Tối nay nhớ dưỡng ẩm cho da nha 🎄✨",
      en: hour < 12 ? "Cozy winter morning! Let's hydrate and glow together ❄️✨" : "Merry season! Ready for a warm holiday routine tonight? 🎄✨",
    };
  }
  return { mood: "idle", vi: hour < 12 ? "Chào buổi sáng! Bắt đầu routine cùng Niks nhé." : "Hôm nay da bạn thế nào?", en: hour < 12 ? "Good morning! Let's do your routine together." : "How's your skin today?" };
}
