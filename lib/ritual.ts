/**
 * Logic thuần cho Chế độ Nghi thức hướng dẫn (Guided Ritual Mode):
 * tự chọn thời gian chờ hợp lý, lời hướng dẫn song ngữ & đạo cụ cho mèo Niks theo nhóm sản phẩm và hoạt chất.
 */
import { ingredientsOf } from "./ingredients";
import type { Product, Step } from "./types";

export type RitualProp =
  | "bubbles"
  | "mist"
  | "active"
  | "mask"
  | "serum"
  | "cream"
  | "nightcap"
  | "sun";

export type RitualStepPlan = {
  seconds: number;
  prop: RitualProp;
  cueVi: string;
  cueEn: string;
};

export const MIN_RITUAL_SECONDS = 15;
export const MAX_RITUAL_SECONDS = 1800; // 30 phút

export function clampRitualSeconds(seconds: number): number {
  if (!Number.isFinite(seconds)) return 45;
  return Math.min(MAX_RITUAL_SECONDS, Math.max(MIN_RITUAL_SECONDS, Math.round(seconds)));
}

/** Định dạng MM:SS (luôn >= 00:00) */
export function formatRitualTime(seconds: number): string {
  const safe = Number.isFinite(seconds) ? Math.max(0, Math.ceil(seconds)) : 0;
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

/** Tự xác định thời gian chờ, hướng dẫn dịu dàng và đạo cụ mèo Niks cho một bước */
export function planRitualStep(product: Product | undefined, tone: "am" | "pm"): RitualStepPlan {
  if (!product) {
    return {
      seconds: 45,
      prop: "serum",
      cueVi: "Thoa nhẹ nhàng và hít thở sâu nhé.",
      cueEn: "Apply gently and take a slow, calm breath.",
    };
  }

  const ing = ingredientsOf(product);
  const g = product.group;
  const text = `${product.name} ${product.note}`;

  if (g === "Mặt nạ") {
    return {
      seconds: 900,
      prop: "mask",
      cueVi: "Thư giãn, để tinh chất thấm sâu 15 phút nha.",
      cueEn: "Unwind and let the essence soak in for 15 minutes.",
    };
  }

  if (g === "Ủ tóc" || /ủ chân tóc|ủ tóc/i.test(product.name)) {
    return {
      seconds: 600,
      prop: "mask",
      cueVi: "Ủ dưỡng êm ái để tóc mềm mượt hơn.",
      cueEn: "Let the treatment nourish your hair softly.",
    };
  }

  if (g === "Sữa rửa mặt" && /nước ấm/i.test(text)) {
    return {
      seconds: 30,
      prop: "bubbles",
      cueVi: "Vỗ nhẹ nước ấm làm dịu da buổi sáng.",
      cueEn: "Splash gently with warm water to wake up your skin.",
    };
  }

  if (g === "Sữa rửa mặt" || g === "Dầu gội") {
    return {
      seconds: 60,
      prop: "bubbles",
      cueVi: "Massage tròn nhẹ nhàng đủ 60 giây nhé.",
      cueEn: "Massage in soft circles for a calm 60 seconds.",
    };
  }

  if (g === "Tẩy trang") {
    return {
      seconds: 45,
      prop: "bubbles",
      cueVi: "Lau nhẹ nhàng, không chà xát mạnh vào da.",
      cueEn: "Sweep gently across your skin without tugging.",
    };
  }

  if (g === "Tẩy da chết" || g === "Tẩy da chết da đầu") {
    return {
      seconds: 45,
      prop: "bubbles",
      cueVi: "Massage thật êm tay rồi rửa sạch nhé.",
      cueEn: "Massage very lightly, then rinse clean.",
    };
  }

  if (ing.includes("retinoid")) {
    return {
      seconds: 120,
      prop: "active",
      cueVi: "Chấm lượng hạt đậu, đợi da khô thoáng trước lớp tiếp theo.",
      cueEn: "Pea-sized amount — let skin settle before the next layer.",
    };
  }

  if (ing.includes("bha") || ing.includes("aha") || ing.includes("azelaic") || ing.includes("bpo")) {
    return {
      seconds: 120,
      prop: "active",
      cueVi: "Để hoạt chất thấm đều 2 phút thật êm ái nhé.",
      cueEn: "Give the active 2 quiet minutes to absorb.",
    };
  }

  if (ing.includes("vitc")) {
    return {
      seconds: 90,
      prop: "active",
      cueVi: "Chờ Vitamin C thấm mịn trước bước kế tiếp.",
      cueEn: "Let Vitamin C sink in before the next layer.",
    };
  }

  if (g === "Chống nắng" || ing.includes("spf")) {
    return {
      seconds: 45,
      prop: "sun",
      cueVi: "Thoa đủ lượng 2 ngón tay và đợi kem tiệp vào da.",
      cueEn: "Apply two fingers' worth and let it set smoothly.",
    };
  }

  if (g === "Toner" || g === "Dầu xả") {
    return {
      seconds: 30,
      prop: "mist",
      cueVi: "Vỗ nhẹ bằng đầu ngón tay cho da ẩm mịn.",
      cueEn: "Pat gently with your fingertips until plump.",
    };
  }

  if (g === "Kem dưỡng / Gel" || g === "Kem dưỡng") {
    return tone === "pm"
      ? {
          seconds: 45,
          prop: "nightcap",
          cueVi: "Khoá ẩm dịu êm để da phục hồi suốt đêm.",
          cueEn: "Seal in moisture softly for overnight repair.",
        }
      : {
          seconds: 45,
          prop: "cream",
          cueVi: "Dưỡng ẩm nhẹ nhàng giúp hàng rào da êm ái.",
          cueEn: "Lock in hydration to keep your skin barrier calm.",
        };
  }

  return {
    seconds: 45,
    prop: "serum",
    cueVi: "Nhỏ vài giọt, áp nhẹ lòng bàn tay cho thấm đều.",
    cueEn: "Press a few drops gently into your skin with warm palms.",
  };
}

/** Ước tính tổng thời gian nghi thức (phút, tối thiểu 1 phút khi có bước) */
export function estimateRitualMinutes(steps: Step[], byId: Record<string, Product>, tone: "am" | "pm"): number {
  if (!steps.length) return 0;
  const totalSec = steps.reduce((sum, s) => sum + planRitualStep(byId[s.p], tone).seconds, 0);
  return Math.max(1, Math.round(totalSec / 60));
}

/** Chỉ số bước đầu tiên chưa tick (hoặc 0 nếu tất cả đã tick) */
export function firstUncheckedIndex(steps: Step[], isDone: (pid: string) => boolean): number {
  const idx = steps.findIndex((s) => !isDone(s.p));
  return idx >= 0 ? idx : 0;
}
