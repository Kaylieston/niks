/**
 * 25 ngày Mùa Vọng Cơ Đốc (1/12 – 25/12) chia theo 4 tuần:
 * Tuần 1: Hy vọng · Tuần 2: Bình an · Tuần 3: Vui mừng · Tuần 4: Yêu thương · Ngày 25: Chúa Giáng Sinh.
 */

export type AdventWeek = 1 | 2 | 3 | 4 | 5;

export type OrnamentKey =
  | "candle"
  | "star"
  | "dove"
  | "angel"
  | "wreath"
  | "lantern"
  | "bell"
  | "manger"
  | "heart"
  | "crown"
  | "snowflake"
  | "pine"
  | "scroll"
  | "cocoa"
  | "olive"
  | "shepherd"
  | "music"
  | "chalet"
  | "moonstar"
  | "ribbon"
  | "gift"
  | "catstar"
  | "gingerbread"
  | "evecandle"
  | "bethlehem";

export type AdventDay = {
  day: number;
  week: AdventWeek;
  ornament: OrnamentKey;
  refVi: string;
  refEn: string;
  verseVi: string;
  verseEn: string;
  noteVi: string;
  noteEn: string;
  treePos: { x: number; y: number };
};

export const ADVENT_WEEKS: Record<AdventWeek, { vi: string; en: string; color: string }> = {
  1: { vi: "Tuần 1 · Hy vọng", en: "Week 1 · Hope", color: "#9C7EC2" },
  2: { vi: "Tuần 2 · Bình an", en: "Week 2 · Peace", color: "#8B72B8" },
  3: { vi: "Tuần 3 · Vui mừng", en: "Week 3 · Joy", color: "#DF7F97" },
  4: { vi: "Tuần 4 · Yêu thương", en: "Week 4 · Love", color: "#9C7EC2" },
  5: { vi: "Giáng Sinh · Ánh Sáng", en: "Christmas · The Light", color: "#FFE699" },
};

export const ADVENT_DAYS: AdventDay[] = [
  /* ===== TUẦN 1: HY VỌNG (1–6/12) ===== */
  {
    day: 1,
    week: 1,
    ornament: "candle",
    refVi: "Giăng 1:5",
    refEn: "John 1:5",
    verseVi: "Ánh sáng chiếu soi trong bóng tối, và bóng tối không thể dập tắt ánh sáng.",
    verseEn: "The light shines in the darkness, and the darkness has not overcome it.",
    noteVi: "Ngọn nến Hy vọng đầu tiên đã sáng. Chúc Kaylie một tháng Mười Hai dịu dàng và bình yên.",
    noteEn: "The first candle of Hope is lit. Wishing you the gentlest start to December, Kaylie.",
    treePos: { x: 72, y: 208 },
  },
  {
    day: 2,
    week: 1,
    ornament: "star",
    refVi: "Rô-ma 15:13",
    refEn: "Romans 15:13",
    verseVi: "Cầu xin Đức Chúa Trời của sự hy vọng làm cho lòng bạn tràn đầy mọi niềm vui và bình an.",
    verseEn: "May the God of hope fill you with all joy and peace as you trust in Him.",
    noteVi: "Hít một hơi thật sâu giữa ngày bận rộn — luôn có niềm hy vọng âm thầm nâng đỡ bạn.",
    noteEn: "Take a slow breath today — quiet hope is holding you steady.",
    treePos: { x: 116, y: 207 },
  },
  {
    day: 3,
    week: 1,
    ornament: "lantern",
    refVi: "Thi Thiên 119:105",
    refEn: "Psalm 119:105",
    verseVi: "Lời Chúa là ngọn đèn cho chân con, ánh sáng cho đường lối con.",
    verseEn: "Your word is a lamp for my feet, a light on my path.",
    noteVi: "Không cần thấy hết cả con đường, chỉ cần một bước nhỏ ấm áp cho hôm nay thôi.",
    noteEn: "You don't need to see the whole road — just one warm step for today.",
    treePos: { x: 160, y: 210 },
  },
  {
    day: 4,
    week: 1,
    ornament: "snowflake",
    refVi: "Ca Thương 3:22–23",
    refEn: "Lamentations 3:22–23",
    verseVi: "Sự thương xót của Chúa mỗi buổi sáng lại mới luôn; sự thành tín Ngài là lớn lắm.",
    verseEn: "His compassions never fail. They are new every morning; great is Your faithfulness.",
    noteVi: "Mỗi buổi sáng rửa mặt là một khởi đầu mới tinh khôi, đầy ân điển.",
    noteEn: "Every morning wash is a fresh beginning wrapped in new mercy.",
    treePos: { x: 204, y: 207 },
  },
  {
    day: 5,
    week: 1,
    ornament: "scroll",
    refVi: "Giê-rê-mi 29:11",
    refEn: "Jeremiah 29:11",
    verseVi: "Ta biết chương trình Ta dành cho các con: chương trình bình an, để ban cho tương lai và hy vọng.",
    verseEn: "For I know the plans I have for you — plans to give you hope and a future.",
    noteVi: "Những điều tốt đẹp đang âm thầm lớn lên như hạt giống dưới lớp tuyết đầu mùa.",
    noteEn: "Good things are quietly growing beneath the winter snow.",
    treePos: { x: 248, y: 208 },
  },
  {
    day: 6,
    week: 1,
    ornament: "pine",
    refVi: "Ê-sai 40:31",
    refEn: "Isaiah 40:31",
    verseVi: "Nhưng ai trông cậy nơi Đức Giê-hô-va sẽ nhận thêm sức mới, cất cánh bay cao như chim ưng.",
    verseEn: "Those who hope in the Lord will renew their strength.",
    noteVi: "Cuối tuần đầu tiên của tháng 12 — hãy để lòng và làn da được nghỉ ngơi thật trọn vẹn nhé.",
    noteEn: "First weekend of December — let both your heart and skin rest deeply.",
    treePos: { x: 78, y: 178 },
  },

  /* ===== TUẦN 2: BÌNH AN (7–13/12) ===== */
  {
    day: 7,
    week: 2,
    ornament: "dove",
    refVi: "Giăng 14:27",
    refEn: "John 14:27",
    verseVi: "Ta để sự bình an lại cho các con; Ta ban sự bình an của Ta cho các con. Lòng các con chớ bối rối.",
    verseEn: "Peace I leave with you; my peace I give you. Do not let your hearts be troubled.",
    noteVi: "Ngọn nến Bình an bừng sáng. Gác lại mọi lo âu ngoài cánh cửa tối nay nha.",
    noteEn: "The candle of Peace glows tonight. Leave every worry outside your door.",
    treePos: { x: 119, y: 176 },
  },
  {
    day: 8,
    week: 2,
    ornament: "olive",
    refVi: "Phi-líp 4:7",
    refEn: "Philippians 4:7",
    verseVi: "Sự bình an của Đức Chúa Trời vượt quá mọi sự hiểu biết sẽ gìn giữ lòng và tâm trí bạn.",
    verseEn: "The peace of God, which transcends all understanding, will guard your heart and mind.",
    noteVi: "Một tối chăm da chậm rãi cũng là cách nói lời cảm ơn với cơ thể mình.",
    noteEn: "A slow evening routine is a quiet thank-you to yourself.",
    treePos: { x: 160, y: 179 },
  },
  {
    day: 9,
    week: 2,
    ornament: "chalet",
    refVi: "Thi Thiên 23:2–3",
    refEn: "Psalm 23:2–3",
    verseVi: "Ngài dẫn tôi đến mé nước bình tịnh. Ngài bổ lại linh hồn tôi.",
    verseEn: "He leads me beside quiet waters; He refreshes my soul.",
    noteVi: "Uống thêm một ly nước ấm và cho tâm hồn một khoảng lặng thật êm.",
    noteEn: "Sip something warm and let your soul breathe beside quiet waters.",
    treePos: { x: 201, y: 176 },
  },
  {
    day: 10,
    week: 2,
    ornament: "moonstar",
    refVi: "Thi Thiên 4:8",
    refEn: "Psalm 4:8",
    verseVi: "Con nằm xuống và ngủ bình an; vì chỉ một mình Chúa làm cho con được ở yên ổn.",
    verseEn: "In peace I will lie down and sleep, for You alone make me dwell in safety.",
    noteVi: "Khoá ẩm thật êm rồi ngủ sớm nhé — giấc ngủ ngon là món quà dịu dàng nhất.",
    noteEn: "Seal in your moisturiser and drift off early — deep rest is a gift.",
    treePos: { x: 242, y: 178 },
  },
  {
    day: 11,
    week: 2,
    ornament: "shepherd",
    refVi: "Ma-thi-ơ 11:28",
    refEn: "Matthew 11:28",
    verseVi: "Hỡi những kẻ mệt mỏi và gánh nặng, hãy đến cùng Ta, Ta sẽ cho các ngươi được yên nghỉ.",
    verseEn: "Come to me, all you who are weary and burdened, and I will give you rest.",
    noteVi: "Nếu hôm nay hơi mệt, chỉ cần rửa mặt và dưỡng ẩm thôi — bạn đã cố gắng rất nhiều rồi.",
    noteEn: "If today felt heavy, cleanse and moisturise is plenty — you've done enough.",
    treePos: { x: 92, y: 148 },
  },
  {
    day: 12,
    week: 2,
    ornament: "cocoa",
    refVi: "Dân Số Ký 6:24–26",
    refEn: "Numbers 6:24–26",
    verseVi: "Nguyện Chúa ban phước và gìn giữ bạn; nguyện Chúa chiếu sáng mặt Ngài trên bạn và ban bình an.",
    verseEn: "The Lord bless you and keep you; the Lord make His face shine on you and give you peace.",
    noteVi: "Chúc gương mặt Kaylie luôn rạng rỡ bình an suốt mùa đông này.",
    noteEn: "May warmth and peace shine gently across your face all winter long.",
    treePos: { x: 126, y: 144 },
  },
  {
    day: 13,
    week: 2,
    ornament: "wreath",
    refVi: "Ê-sai 26:3",
    refEn: "Isaiah 26:3",
    verseVi: "Chúa sẽ gìn giữ người nào có lòng kiên định trong sự bình an trọn vẹn, vì người ấy nhờ cậy Ngài.",
    verseEn: "You will keep in perfect peace those whose minds are steadfast, because they trust in You.",
    noteVi: "Một nửa hành trình Mùa Vọng đang đến gần — cây thông của bạn bắt đầu lung linh lắm rồi!",
    noteEn: "Halfway through Advent — look how bright your tree is becoming!",
    treePos: { x: 160, y: 147 },
  },

  /* ===== TUẦN 3: VUI MỪNG · GAUDETE (14–19/12) ===== */
  {
    day: 14,
    week: 3,
    ornament: "bell",
    refVi: "Lu-ca 2:10",
    refEn: "Luke 2:10",
    verseVi: "Đừng sợ chi! Này, ta báo cho các ngươi một tin lành sẽ là sự vui mừng lớn cho muôn dân.",
    verseEn: "Do not be afraid. I bring you good news that will cause great joy for all the people.",
    noteVi: "Ngọn nến hồng Vui mừng đã thắp sáng! Hôm nay hãy mỉm cười thật tươi nha.",
    noteEn: "The rose candle of Joy is lit! Let a bright smile find you today.",
    treePos: { x: 194, y: 144 },
  },
  {
    day: 15,
    week: 3,
    ornament: "music",
    refVi: "Thi Thiên 98:4",
    refEn: "Psalm 98:4",
    verseVi: "Hỡi cả trái đất, hãy cất tiếng reo mừng Đức Giê-hô-va; hãy bật lên lời ca hát vui vẻ.",
    verseEn: "Shout for joy to the Lord, all the earth, burst into jubilant song with music.",
    noteVi: "Bật một bản nhạc Giáng Sinh nhẹ nhàng trong lúc làm routine tối nay nhé 🎶",
    noteEn: "Put on a cozy carol while doing your evening routine tonight 🎶",
    treePos: { x: 228, y: 148 },
  },
  {
    day: 16,
    week: 3,
    ornament: "gingerbread",
    refVi: "Nê-hê-mi 8:10",
    refEn: "Nehemiah 8:10",
    verseVi: "Sự vui mừng của Đức Giê-hô-va chính là sức mạnh của các bạn.",
    verseEn: "The joy of the Lord is your strength.",
    noteVi: "Niềm vui nho nhỏ mỗi ngày nuôi dưỡng cả tinh thần lẫn làn da căng bóng.",
    noteEn: "Small daily joys nourish both your spirit and your glow.",
    treePos: { x: 108, y: 116 },
  },
  {
    day: 17,
    week: 3,
    ornament: "catstar",
    refVi: "Châm Ngôn 17:22",
    refEn: "Proverbs 17:22",
    verseVi: "Lòng vui mừng vốn một phương thuốc hay.",
    verseEn: "A cheerful heart is good medicine.",
    noteVi: "Mèo Niks gửi bạn một cái cụng mũi chúc ngày mới thật nhẹ nhàng và vui vẻ 🐱✨",
    noteEn: "Niks sends a tiny nose boop for a lighthearted, joyful day 🐱✨",
    treePos: { x: 142, y: 113 },
  },
  {
    day: 18,
    week: 3,
    ornament: "angel",
    refVi: "Thi Thiên 16:11",
    refEn: "Psalm 16:11",
    verseVi: "Trước mặt Chúa có trọn sự khoái lạc; tại bên hữu Chúa có điều vui sướng vô cùng.",
    verseEn: "You fill me with joy in Your presence, with eternal pleasures at Your right hand.",
    noteVi: "Còn một tuần nữa thôi là đến Giáng Sinh — đếm những điều khiến bạn mỉm cười hôm nay nhé.",
    noteEn: "Just a week until Christmas — count one sweet thing that made you smile today.",
    treePos: { x: 178, y: 113 },
  },
  {
    day: 19,
    week: 3,
    ornament: "gift",
    refVi: "Gia-cơ 1:17",
    refEn: "James 1:17",
    verseVi: "Mọi ân điển tốt lành cùng sự ban cho trọn vẹn đều đến từ nơi cao, bởi Cha của sự sáng.",
    verseEn: "Every good and perfect gift is from above, coming down from the Father of lights.",
    noteVi: "Bạn chính là một món quà quý giá và tuyệt đẹp theo cách riêng của mình.",
    noteEn: "You are wonderfully made — a precious gift just as you are.",
    treePos: { x: 212, y: 116 },
  },

  /* ===== TUẦN 4: YÊU THƯƠNG (20–24/12) ===== */
  {
    day: 20,
    week: 4,
    ornament: "heart",
    refVi: "1 Giăng 4:19",
    refEn: "1 John 4:19",
    verseVi: "Chúng ta yêu thương, vì Chúa đã yêu thương chúng ta trước.",
    verseEn: "We love because He first loved us.",
    noteVi: "Ngọn nến Yêu thương thứ tư đã sáng — cảm ơn Kaylie vì luôn mang sự ấm áp đến cho mọi người.",
    noteEn: "The fourth candle of Love is lit — thank you for bringing warmth wherever you go.",
    treePos: { x: 125, y: 86 },
  },
  {
    day: 21,
    week: 4,
    ornament: "ribbon",
    refVi: "1 Cô-rinh-tô 13:4, 7",
    refEn: "1 Corinthians 13:4, 7",
    verseVi: "Tình yêu thương hay nhịn nhục, tình yêu thương hay nhân từ… luôn tin tưởng, luôn hy vọng.",
    verseEn: "Love is patient, love is kind… it always trusts, always hopes, always perseveres.",
    noteVi: "Hãy thật dịu dàng và kiên nhẫn với chính mình hôm nay, như cách bạn dịu dàng với người khác.",
    noteEn: "Be just as gentle and patient with yourself today as you are with everyone else.",
    treePos: { x: 160, y: 84 },
  },
  {
    day: 22,
    week: 4,
    ornament: "crown",
    refVi: "Giăng 3:16",
    refEn: "John 3:16",
    verseVi: "Vì Đức Chúa Trời yêu thương thế gian, đến nỗi đã ban Con Một của Ngài.",
    verseEn: "For God so loved the world that He gave His one and only Son.",
    noteVi: "Món quà lớn nhất của mùa lễ không nằm trong giấy gói — mà là tình yêu vô điều kiện.",
    noteEn: "The greatest gift of the season isn't wrapped in paper — it's unconditional love.",
    treePos: { x: 195, y: 86 },
  },
  {
    day: 23,
    week: 4,
    ornament: "manger",
    refVi: "Ê-sai 9:6",
    refEn: "Isaiah 9:6",
    verseVi: "Vì có một Con Trẻ sanh cho chúng ta… danh Ngài là Đấng Lạ Lùng, Chúa Bình An.",
    verseEn: "For to us a child is born… and He will be called Wonderful Counselor, Prince of Peace.",
    noteVi: "Chỉ còn một đêm nữa là Đêm Thánh — chuẩn bị một buổi tối thật ấm áp nhé.",
    noteEn: "One sleep away from Christmas Eve — get ready for the coziest holy night.",
    treePos: { x: 177, y: 58 },
  },
  {
    day: 24,
    week: 4,
    ornament: "evecandle",
    refVi: "Ma-thi-ơ 1:23",
    refEn: "Matthew 1:23",
    verseVi: "Người ta sẽ đặt tên Con Trẻ ấy là Em-ma-nu-ên, nghĩa là Đức Chúa Trời ở cùng chúng ta.",
    verseEn: "And they will call Him Immanuel — which means 'God with us.'",
    noteVi: "Đêm Giáng Sinh an lành! Bên dưới có một phong thư niêm sáp đỏ gửi riêng cho Kaylie…",
    noteEn: "Blessed Christmas Eve! There's a wax-sealed letter waiting below just for you, Kaylie…",
    treePos: { x: 143, y: 58 },
  },

  /* ===== NGÀY 25: GIÁNG SINH · NGÔI SAO BÊ-LEM ===== */
  {
    day: 25,
    week: 5,
    ornament: "bethlehem",
    refVi: "Lu-ca 2:11, 14",
    refEn: "Luke 2:11, 14",
    verseVi: "Hôm nay tại thành Đa-vít đã sanh cho các ngươi một Đấng Cứu Thế… Sáng danh Chúa trên các từng trời rất cao, bình an dưới đất, ân trạch cho loài người!",
    verseEn: "Today in the town of David a Savior has been born to you… Glory to God in the highest heaven, and on earth peace to those on whom His favor rests!",
    noteVi: "Giáng Sinh An Lành, Kaylie! Ngôi Sao Bê-lem đã thắp sáng đỉnh cây thông — mở bức thư Giáng Sinh bên dưới nhé ✨",
    noteEn: "Merry Christmas, Kaylie! The Star of Bethlehem crowns your tree — break the wax seal below ✨",
    treePos: { x: 160, y: 24 },
  },
];

export function getAdventDay(day: number): AdventDay | undefined {
  return ADVENT_DAYS.find((d) => d.day === day);
}
