// Thai Calendar Festival Theme Engine (±3 days before & after each festival, Asia/Bangkok timezone)

const WINDOW_DAYS = 3;

export const THAI_FESTIVAL_THEMES = {
  default: {
    id: 'default',
    name: 'ธีมปกติ (Fintech Blue)',
    shortName: 'ปกติ',
    emoji: '✨',
    greeting: 'ระบบบัญชีหนี้ส่วนตัว',
    dateSummary: 'ใช้เมื่อไม่อยู่ในช่วงเทศกาล (±3 วัน)',
    btnPrimary:
      'bg-gradient-to-r from-blue-600 to-indigo-600 text-white hover:from-blue-500 hover:to-indigo-500 shadow-sm shadow-blue-600/25 active:scale-[0.985]',
    pillActive:
      'bg-gradient-to-r from-blue-600 to-indigo-600 text-white border-blue-600 shadow-sm shadow-blue-600/20',
    brandIcon:
      'bg-gradient-to-br from-blue-600 to-indigo-600 text-white shadow-sm shadow-blue-600/25',
    brandIconLarge:
      'bg-gradient-to-br from-blue-500 to-indigo-500 text-white shadow-lg shadow-blue-950/40 ring-1 ring-white/20',
    sidebarActive:
      'bg-gradient-to-r from-blue-600 to-indigo-600 text-white font-semibold shadow-sm shadow-blue-600/25',
    notchPill:
      'bg-gradient-to-r from-blue-600 to-indigo-600 shadow-md shadow-blue-600/35',
    heroDark:
      'bg-gradient-to-br from-[#0F172A] via-[#172554] to-[#1E3A8A] border-blue-800/60 text-white shadow-xl shadow-blue-950/40',
    heroLight:
      'bg-gradient-to-br from-[#1E3A8A] via-[#1D4ED8] to-[#4338CA] border-blue-700/40 text-white shadow-xl shadow-blue-900/20',
    lockAside:
      'bg-gradient-to-br from-[#0F172A] via-[#172554] to-[#1E3A8A] border-blue-900/50',
    pinDotDark: 'bg-blue-400 border-blue-400 scale-110 shadow-sm shadow-blue-400/50',
    pinDotLight: 'bg-blue-600 border-blue-600 scale-110 shadow-sm shadow-blue-600/40',
    bannerDark: 'bg-blue-500/10 border-blue-500/25 text-blue-100',
    bannerLight: 'bg-blue-50/80 border-blue-200/80 text-slate-800',
    bannerIconDark: 'text-blue-400',
    bannerIconLight: 'text-blue-600',
    badgeDark: 'bg-blue-500/15 border-blue-500/30 text-blue-200',
    badgeLight: 'bg-blue-50 border-blue-200 text-blue-700',
    swatch: '#2563EB',
  },
  new_year: {
    id: 'new_year',
    name: 'เทศกาลปีใหม่',
    shortName: 'ปีใหม่',
    emoji: '🎆',
    greeting: 'สวัสดีปีใหม่ ขอให้เฮงๆ รวยๆ',
    dateSummary: '1 ม.ค. (ธีมทำงาน 29 ธ.ค. – 4 ม.ค.)',
    btnPrimary:
      'bg-gradient-to-r from-amber-500 to-yellow-600 text-white hover:from-amber-400 hover:to-yellow-500 shadow-sm shadow-amber-500/30 active:scale-[0.985]',
    pillActive:
      'bg-gradient-to-r from-amber-500 to-yellow-600 text-white border-amber-500 shadow-sm shadow-amber-500/25',
    brandIcon:
      'bg-gradient-to-br from-amber-500 to-yellow-600 text-white shadow-sm shadow-amber-500/30',
    brandIconLarge:
      'bg-gradient-to-br from-amber-400 to-yellow-600 text-white shadow-lg shadow-amber-950/40 ring-1 ring-white/25',
    sidebarActive:
      'bg-gradient-to-r from-amber-500 to-yellow-600 text-white font-semibold shadow-sm shadow-amber-500/25',
    notchPill:
      'bg-gradient-to-r from-amber-500 to-yellow-600 shadow-md shadow-amber-500/35',
    heroDark:
      'bg-gradient-to-br from-[#0F172A] via-[#1E1B4B] to-[#78350F] border-amber-700/50 text-white shadow-xl shadow-amber-950/40',
    heroLight:
      'bg-gradient-to-br from-[#1E1B4B] via-[#3730A3] to-[#B45309] border-amber-500/40 text-white shadow-xl shadow-amber-900/20',
    lockAside:
      'bg-gradient-to-br from-[#0F172A] via-[#1E1B4B] to-[#78350F] border-amber-800/40',
    pinDotDark: 'bg-amber-400 border-amber-400 scale-110 shadow-sm shadow-amber-400/50',
    pinDotLight: 'bg-amber-500 border-amber-500 scale-110 shadow-sm shadow-amber-500/40',
    bannerDark: 'bg-amber-500/10 border-amber-500/30 text-amber-100',
    bannerLight: 'bg-amber-50/90 border-amber-200 text-amber-950',
    bannerIconDark: 'text-amber-400',
    bannerIconLight: 'text-amber-600',
    badgeDark: 'bg-amber-500/15 border-amber-500/35 text-amber-200',
    badgeLight: 'bg-amber-50 border-amber-200 text-amber-800',
    swatch: '#D97706',
  },
  chinese_new_year: {
    id: 'chinese_new_year',
    name: 'เทศกาลตรุษจีน',
    shortName: 'ตรุษจีน',
    emoji: '🏮',
    greeting: 'ซินเจียยู่อี่ ซินนี้ฮวดไช้',
    dateSummary: 'วันตรุษจีนตามปฏิทินจันทรคติ (±3 วัน)',
    btnPrimary:
      'bg-gradient-to-r from-red-600 to-amber-600 text-white hover:from-red-500 hover:to-amber-500 shadow-sm shadow-red-600/30 active:scale-[0.985]',
    pillActive:
      'bg-gradient-to-r from-red-600 to-amber-600 text-white border-red-600 shadow-sm shadow-red-600/25',
    brandIcon:
      'bg-gradient-to-br from-red-600 to-amber-500 text-white shadow-sm shadow-red-600/30',
    brandIconLarge:
      'bg-gradient-to-br from-red-500 to-amber-500 text-white shadow-lg shadow-red-950/40 ring-1 ring-amber-300/30',
    sidebarActive:
      'bg-gradient-to-r from-red-600 to-amber-600 text-white font-semibold shadow-sm shadow-red-600/25',
    notchPill:
      'bg-gradient-to-r from-red-600 to-amber-500 shadow-md shadow-red-600/35',
    heroDark:
      'bg-gradient-to-br from-[#450A0A] via-[#7F1D1D] to-[#92400E] border-red-800/60 text-white shadow-xl shadow-red-950/50',
    heroLight:
      'bg-gradient-to-br from-[#991B1B] via-[#DC2626] to-[#D97706] border-red-500/40 text-white shadow-xl shadow-red-900/25',
    lockAside:
      'bg-gradient-to-br from-[#450A0A] via-[#7F1D1D] to-[#92400E] border-red-900/50',
    pinDotDark: 'bg-amber-400 border-amber-400 scale-110 shadow-sm shadow-amber-400/50',
    pinDotLight: 'bg-red-600 border-red-600 scale-110 shadow-sm shadow-red-600/40',
    bannerDark: 'bg-red-500/15 border-red-500/30 text-red-100',
    bannerLight: 'bg-red-50/90 border-red-200 text-red-950',
    bannerIconDark: 'text-amber-400',
    bannerIconLight: 'text-red-600',
    badgeDark: 'bg-red-500/20 border-red-500/35 text-amber-200',
    badgeLight: 'bg-red-50 border-red-200 text-red-700',
    swatch: '#DC2626',
  },
  valentine: {
    id: 'valentine',
    name: 'วันวาเลนไทน์',
    shortName: 'วาเลนไทน์',
    emoji: '💝',
    greeting: 'สุขสันต์วันแห่งความรัก',
    dateSummary: '14 ก.พ. (ธีมทำงาน 11 – 17 ก.พ.)',
    btnPrimary:
      'bg-gradient-to-r from-rose-500 to-pink-600 text-white hover:from-rose-400 hover:to-pink-500 shadow-sm shadow-rose-500/30 active:scale-[0.985]',
    pillActive:
      'bg-gradient-to-r from-rose-500 to-pink-600 text-white border-rose-500 shadow-sm shadow-rose-500/25',
    brandIcon:
      'bg-gradient-to-br from-rose-500 to-pink-600 text-white shadow-sm shadow-rose-500/30',
    brandIconLarge:
      'bg-gradient-to-br from-rose-400 to-pink-600 text-white shadow-lg shadow-rose-950/40 ring-1 ring-white/25',
    sidebarActive:
      'bg-gradient-to-r from-rose-500 to-pink-600 text-white font-semibold shadow-sm shadow-rose-500/25',
    notchPill:
      'bg-gradient-to-r from-rose-500 to-pink-600 shadow-md shadow-rose-500/35',
    heroDark:
      'bg-gradient-to-br from-[#4C0519] via-[#881337] to-[#9D174D] border-rose-800/60 text-white shadow-xl shadow-rose-950/50',
    heroLight:
      'bg-gradient-to-br from-[#BE123C] via-[#E11D48] to-[#DB2777] border-rose-400/40 text-white shadow-xl shadow-rose-900/25',
    lockAside:
      'bg-gradient-to-br from-[#4C0519] via-[#881337] to-[#9D174D] border-rose-900/50',
    pinDotDark: 'bg-pink-400 border-pink-400 scale-110 shadow-sm shadow-pink-400/50',
    pinDotLight: 'bg-rose-500 border-rose-500 scale-110 shadow-sm shadow-rose-500/40',
    bannerDark: 'bg-rose-500/15 border-rose-500/30 text-rose-100',
    bannerLight: 'bg-rose-50/90 border-rose-200 text-rose-950',
    bannerIconDark: 'text-pink-400',
    bannerIconLight: 'text-rose-600',
    badgeDark: 'bg-rose-500/20 border-rose-500/35 text-pink-200',
    badgeLight: 'bg-rose-50 border-rose-200 text-rose-700',
    swatch: '#E11D48',
  },
  makha_bucha: {
    id: 'makha_bucha',
    name: 'วันมาฆบูชา',
    shortName: 'มาฆบูชา',
    emoji: '🕯️',
    greeting: 'วันมาฆบูชา ทำความดี ละเว้นความชั่ว',
    dateSummary: 'ขึ้น 15 ค่ำ เดือน 3 (±3 วัน)',
    btnPrimary:
      'bg-gradient-to-r from-amber-600 to-orange-500 text-white hover:from-amber-500 hover:to-orange-400 shadow-sm shadow-amber-600/25 active:scale-[0.985]',
    pillActive:
      'bg-gradient-to-r from-amber-600 to-orange-500 text-white border-amber-600 shadow-sm shadow-amber-600/20',
    brandIcon:
      'bg-gradient-to-br from-amber-500 to-orange-600 text-white shadow-sm shadow-amber-600/25',
    brandIconLarge:
      'bg-gradient-to-br from-amber-400 to-orange-500 text-white shadow-lg shadow-amber-950/40 ring-1 ring-white/25',
    sidebarActive:
      'bg-gradient-to-r from-amber-600 to-orange-500 text-white font-semibold shadow-sm shadow-amber-600/25',
    notchPill:
      'bg-gradient-to-r from-amber-600 to-orange-500 shadow-md shadow-amber-600/35',
    heroDark:
      'bg-gradient-to-br from-[#271204] via-[#78350F] to-[#9A3412] border-amber-800/60 text-white shadow-xl shadow-amber-950/50',
    heroLight:
      'bg-gradient-to-br from-[#92400E] via-[#D97706] to-[#EA580C] border-amber-500/40 text-white shadow-xl shadow-amber-900/20',
    lockAside:
      'bg-gradient-to-br from-[#271204] via-[#78350F] to-[#9A3412] border-amber-900/50',
    pinDotDark: 'bg-amber-400 border-amber-400 scale-110 shadow-sm shadow-amber-400/50',
    pinDotLight: 'bg-amber-600 border-amber-600 scale-110 shadow-sm shadow-amber-600/40',
    bannerDark: 'bg-amber-500/15 border-amber-500/30 text-amber-100',
    bannerLight: 'bg-amber-50/90 border-amber-200 text-amber-950',
    bannerIconDark: 'text-amber-400',
    bannerIconLight: 'text-amber-600',
    badgeDark: 'bg-amber-500/20 border-amber-500/35 text-amber-200',
    badgeLight: 'bg-amber-50 border-amber-200 text-amber-800',
    swatch: '#EA580C',
  },
  songkran: {
    id: 'songkran',
    name: 'เทศกาลสงกรานต์',
    shortName: 'สงกรานต์',
    emoji: '💦',
    greeting: 'สุขสันต์วันสงกรานต์ สวัสดีปีใหม่ไทย',
    dateSummary: '13–15 เม.ย. (ธีมทำงาน 10 – 18 เม.ย.)',
    btnPrimary:
      'bg-gradient-to-r from-cyan-500 to-sky-600 text-white hover:from-cyan-400 hover:to-sky-500 shadow-sm shadow-cyan-500/30 active:scale-[0.985]',
    pillActive:
      'bg-gradient-to-r from-cyan-500 to-sky-600 text-white border-cyan-500 shadow-sm shadow-cyan-500/25',
    brandIcon:
      'bg-gradient-to-br from-cyan-500 to-sky-600 text-white shadow-sm shadow-cyan-500/30',
    brandIconLarge:
      'bg-gradient-to-br from-cyan-400 to-sky-600 text-white shadow-lg shadow-cyan-950/40 ring-1 ring-white/25',
    sidebarActive:
      'bg-gradient-to-r from-cyan-500 to-sky-600 text-white font-semibold shadow-sm shadow-cyan-500/25',
    notchPill:
      'bg-gradient-to-r from-cyan-500 to-sky-600 shadow-md shadow-cyan-500/35',
    heroDark:
      'bg-gradient-to-br from-[#083344] via-[#155E75] to-[#0369A1] border-cyan-700/60 text-white shadow-xl shadow-cyan-950/50',
    heroLight:
      'bg-gradient-to-br from-[#0E7490] via-[#06B6D4] to-[#0284C7] border-cyan-400/40 text-white shadow-xl shadow-cyan-900/20',
    lockAside:
      'bg-gradient-to-br from-[#083344] via-[#155E75] to-[#0369A1] border-cyan-800/50',
    pinDotDark: 'bg-cyan-400 border-cyan-400 scale-110 shadow-sm shadow-cyan-400/50',
    pinDotLight: 'bg-cyan-600 border-cyan-600 scale-110 shadow-sm shadow-cyan-600/40',
    bannerDark: 'bg-cyan-500/15 border-cyan-500/30 text-cyan-100',
    bannerLight: 'bg-cyan-50/90 border-cyan-200 text-cyan-950',
    bannerIconDark: 'text-cyan-400',
    bannerIconLight: 'text-cyan-600',
    badgeDark: 'bg-cyan-500/20 border-cyan-500/35 text-cyan-200',
    badgeLight: 'bg-cyan-50 border-cyan-200 text-cyan-800',
    swatch: '#06B6D4',
  },
  visakha_bucha: {
    id: 'visakha_bucha',
    name: 'วันวิสาขบูชา',
    shortName: 'วิสาขบูชา',
    emoji: '🪷',
    greeting: 'วันวิสาขบูชา อิ่มบุญ สุขใจ',
    dateSummary: 'ขึ้น 15 ค่ำ เดือน 6 (±3 วัน)',
    btnPrimary:
      'bg-gradient-to-r from-amber-500 to-yellow-600 text-white hover:from-amber-400 hover:to-yellow-500 shadow-sm shadow-amber-500/25 active:scale-[0.985]',
    pillActive:
      'bg-gradient-to-r from-amber-500 to-yellow-600 text-white border-amber-500 shadow-sm shadow-amber-500/20',
    brandIcon:
      'bg-gradient-to-br from-amber-500 to-yellow-600 text-white shadow-sm shadow-amber-500/25',
    brandIconLarge:
      'bg-gradient-to-br from-amber-400 to-yellow-600 text-white shadow-lg shadow-amber-950/40 ring-1 ring-white/25',
    sidebarActive:
      'bg-gradient-to-r from-amber-500 to-yellow-600 text-white font-semibold shadow-sm shadow-amber-500/25',
    notchPill:
      'bg-gradient-to-r from-amber-500 to-yellow-600 shadow-md shadow-amber-500/35',
    heroDark:
      'bg-gradient-to-br from-[#2B1803] via-[#713F12] to-[#A16207] border-yellow-800/60 text-white shadow-xl shadow-amber-950/50',
    heroLight:
      'bg-gradient-to-br from-[#854D0E] via-[#CA8A04] to-[#D97706] border-yellow-500/40 text-white shadow-xl shadow-amber-900/20',
    lockAside:
      'bg-gradient-to-br from-[#2B1803] via-[#713F12] to-[#A16207] border-yellow-900/50',
    pinDotDark: 'bg-yellow-400 border-yellow-400 scale-110 shadow-sm shadow-yellow-400/50',
    pinDotLight: 'bg-amber-600 border-amber-600 scale-110 shadow-sm shadow-amber-600/40',
    bannerDark: 'bg-yellow-500/15 border-yellow-500/30 text-yellow-100',
    bannerLight: 'bg-yellow-50/90 border-yellow-200 text-amber-950',
    bannerIconDark: 'text-yellow-400',
    bannerIconLight: 'text-amber-600',
    badgeDark: 'bg-yellow-500/20 border-yellow-500/35 text-yellow-200',
    badgeLight: 'bg-yellow-50 border-yellow-200 text-amber-800',
    swatch: '#CA8A04',
  },
  asarnha_khao_phansa: {
    id: 'asarnha_khao_phansa',
    name: 'วันอาสาฬหบูชา / เข้าพรรษา',
    shortName: 'เข้าพรรษา',
    emoji: '🙏',
    greeting: 'วันอาสาฬหบูชาและวันเข้าพรรษา',
    dateSummary: 'ขึ้น 15 ค่ำ – แรม 1 ค่ำ เดือน 8 (±3 วัน)',
    btnPrimary:
      'bg-gradient-to-r from-amber-600 to-yellow-600 text-white hover:from-amber-500 hover:to-yellow-500 shadow-sm shadow-amber-600/25 active:scale-[0.985]',
    pillActive:
      'bg-gradient-to-r from-amber-600 to-yellow-600 text-white border-amber-600 shadow-sm shadow-amber-600/20',
    brandIcon:
      'bg-gradient-to-br from-amber-600 to-yellow-500 text-white shadow-sm shadow-amber-600/25',
    brandIconLarge:
      'bg-gradient-to-br from-amber-500 to-yellow-500 text-white shadow-lg shadow-amber-950/40 ring-1 ring-white/25',
    sidebarActive:
      'bg-gradient-to-r from-amber-600 to-yellow-600 text-white font-semibold shadow-sm shadow-amber-600/25',
    notchPill:
      'bg-gradient-to-r from-amber-600 to-yellow-600 shadow-md shadow-amber-600/35',
    heroDark:
      'bg-gradient-to-br from-[#2B1504] via-[#78350F] to-[#854D0E] border-amber-800/60 text-white shadow-xl shadow-amber-950/50',
    heroLight:
      'bg-gradient-to-br from-[#92400E] via-[#B45309] to-[#CA8A04] border-amber-500/40 text-white shadow-xl shadow-amber-900/20',
    lockAside:
      'bg-gradient-to-br from-[#2B1504] via-[#78350F] to-[#854D0E] border-amber-900/50',
    pinDotDark: 'bg-amber-400 border-amber-400 scale-110 shadow-sm shadow-amber-400/50',
    pinDotLight: 'bg-amber-600 border-amber-600 scale-110 shadow-sm shadow-amber-600/40',
    bannerDark: 'bg-amber-500/15 border-amber-500/30 text-amber-100',
    bannerLight: 'bg-amber-50/90 border-amber-200 text-amber-950',
    bannerIconDark: 'text-amber-400',
    bannerIconLight: 'text-amber-600',
    badgeDark: 'bg-amber-500/20 border-amber-500/35 text-amber-200',
    badgeLight: 'bg-amber-50 border-amber-200 text-amber-800',
    swatch: '#B45309',
  },
  mothers_day: {
    id: 'mothers_day',
    name: 'วันแม่แห่งชาติ',
    shortName: 'วันแม่',
    emoji: '🩵',
    greeting: 'สุขสันต์วันแม่แห่งชาติ 12 สิงหาคม',
    dateSummary: '12 ส.ค. (ธีมทำงาน 9 – 15 ส.ค.)',
    btnPrimary:
      'bg-gradient-to-r from-sky-500 to-blue-600 text-white hover:from-sky-400 hover:to-blue-500 shadow-sm shadow-sky-500/30 active:scale-[0.985]',
    pillActive:
      'bg-gradient-to-r from-sky-500 to-blue-600 text-white border-sky-500 shadow-sm shadow-sky-500/25',
    brandIcon:
      'bg-gradient-to-br from-sky-500 to-blue-600 text-white shadow-sm shadow-sky-500/30',
    brandIconLarge:
      'bg-gradient-to-br from-sky-400 to-blue-600 text-white shadow-lg shadow-sky-950/40 ring-1 ring-white/25',
    sidebarActive:
      'bg-gradient-to-r from-sky-500 to-blue-600 text-white font-semibold shadow-sm shadow-sky-500/25',
    notchPill:
      'bg-gradient-to-r from-sky-500 to-blue-600 shadow-md shadow-sky-500/35',
    heroDark:
      'bg-gradient-to-br from-[#082F49] via-[#075985] to-[#1D4ED8] border-sky-700/60 text-white shadow-xl shadow-sky-950/50',
    heroLight:
      'bg-gradient-to-br from-[#0284C7] via-[#0EA5E9] to-[#2563EB] border-sky-400/40 text-white shadow-xl shadow-sky-900/20',
    lockAside:
      'bg-gradient-to-br from-[#082F49] via-[#075985] to-[#1D4ED8] border-sky-800/50',
    pinDotDark: 'bg-sky-400 border-sky-400 scale-110 shadow-sm shadow-sky-400/50',
    pinDotLight: 'bg-sky-600 border-sky-600 scale-110 shadow-sm shadow-sky-600/40',
    bannerDark: 'bg-sky-500/15 border-sky-500/30 text-sky-100',
    bannerLight: 'bg-sky-50/90 border-sky-200 text-sky-950',
    bannerIconDark: 'text-sky-400',
    bannerIconLight: 'text-sky-600',
    badgeDark: 'bg-sky-500/20 border-sky-500/35 text-sky-200',
    badgeLight: 'bg-sky-50 border-sky-200 text-sky-800',
    swatch: '#0EA5E9',
  },
  halloween: {
    id: 'halloween',
    name: 'เทศกาลฮาโลวีน',
    shortName: 'ฮาโลวีน',
    emoji: '🎃',
    greeting: 'Happy Halloween คืนหลอนแต่ยอดไม่หลอน',
    dateSummary: '31 ต.ค. (ธีมทำงาน 28 ต.ค. – 3 พ.ย.)',
    btnPrimary:
      'bg-gradient-to-r from-orange-500 to-purple-700 text-white hover:from-orange-400 hover:to-purple-600 shadow-sm shadow-purple-700/30 active:scale-[0.985]',
    pillActive:
      'bg-gradient-to-r from-orange-500 to-purple-700 text-white border-orange-500 shadow-sm shadow-purple-700/25',
    brandIcon:
      'bg-gradient-to-br from-orange-500 to-purple-700 text-white shadow-sm shadow-purple-700/30',
    brandIconLarge:
      'bg-gradient-to-br from-orange-500 to-purple-700 text-white shadow-lg shadow-purple-950/50 ring-1 ring-orange-300/30',
    sidebarActive:
      'bg-gradient-to-r from-orange-500 to-purple-700 text-white font-semibold shadow-sm shadow-purple-700/25',
    notchPill:
      'bg-gradient-to-r from-orange-500 to-purple-700 shadow-md shadow-purple-700/35',
    heroDark:
      'bg-gradient-to-br from-[#1E1B4B] via-[#4C1D95] to-[#9A3412] border-purple-700/60 text-white shadow-xl shadow-purple-950/50',
    heroLight:
      'bg-gradient-to-br from-[#3B0764] via-[#6B21A8] to-[#EA580C] border-purple-500/40 text-white shadow-xl shadow-purple-900/25',
    lockAside:
      'bg-gradient-to-br from-[#1E1B4B] via-[#4C1D95] to-[#9A3412] border-purple-800/50',
    pinDotDark: 'bg-orange-400 border-orange-400 scale-110 shadow-sm shadow-orange-400/50',
    pinDotLight: 'bg-orange-500 border-orange-500 scale-110 shadow-sm shadow-orange-500/40',
    bannerDark: 'bg-purple-500/15 border-purple-500/30 text-purple-100',
    bannerLight: 'bg-purple-50/90 border-purple-200 text-purple-950',
    bannerIconDark: 'text-orange-400',
    bannerIconLight: 'text-purple-700',
    badgeDark: 'bg-purple-500/20 border-purple-500/35 text-orange-200',
    badgeLight: 'bg-purple-50 border-purple-200 text-purple-800',
    swatch: '#9333EA',
  },
  loy_krathong: {
    id: 'loy_krathong',
    name: 'เทศกาลลอยกระทง',
    shortName: 'ลอยกระทง',
    emoji: '🌕',
    greeting: 'สุขสันต์วันลอยกระทง คืนเพ็ญเดือนสิบสอง',
    dateSummary: 'ขึ้น 15 ค่ำ เดือน 12 (±3 วัน)',
    btnPrimary:
      'bg-gradient-to-r from-indigo-600 to-amber-500 text-white hover:from-indigo-500 hover:to-amber-400 shadow-sm shadow-indigo-600/30 active:scale-[0.985]',
    pillActive:
      'bg-gradient-to-r from-indigo-600 to-amber-500 text-white border-indigo-600 shadow-sm shadow-indigo-600/25',
    brandIcon:
      'bg-gradient-to-br from-indigo-600 to-amber-500 text-white shadow-sm shadow-indigo-600/30',
    brandIconLarge:
      'bg-gradient-to-br from-indigo-500 to-amber-500 text-white shadow-lg shadow-indigo-950/50 ring-1 ring-amber-300/30',
    sidebarActive:
      'bg-gradient-to-r from-indigo-600 to-amber-500 text-white font-semibold shadow-sm shadow-indigo-600/25',
    notchPill:
      'bg-gradient-to-r from-indigo-600 to-amber-500 shadow-md shadow-indigo-600/35',
    heroDark:
      'bg-gradient-to-br from-[#0F172A] via-[#312E81] to-[#92400E] border-indigo-700/60 text-white shadow-xl shadow-indigo-950/50',
    heroLight:
      'bg-gradient-to-br from-[#1E1B4B] via-[#4338CA] to-[#D97706] border-indigo-500/40 text-white shadow-xl shadow-indigo-900/25',
    lockAside:
      'bg-gradient-to-br from-[#0F172A] via-[#312E81] to-[#92400E] border-indigo-800/50',
    pinDotDark: 'bg-amber-400 border-amber-400 scale-110 shadow-sm shadow-amber-400/50',
    pinDotLight: 'bg-indigo-600 border-indigo-600 scale-110 shadow-sm shadow-indigo-600/40',
    bannerDark: 'bg-indigo-500/15 border-indigo-500/30 text-indigo-100',
    bannerLight: 'bg-indigo-50/90 border-indigo-200 text-indigo-950',
    bannerIconDark: 'text-amber-400',
    bannerIconLight: 'text-indigo-600',
    badgeDark: 'bg-indigo-500/20 border-indigo-500/35 text-amber-200',
    badgeLight: 'bg-indigo-50 border-indigo-200 text-indigo-800',
    swatch: '#4F46E5',
  },
  fathers_day: {
    id: 'fathers_day',
    name: 'วันพ่อแห่งชาติ',
    shortName: 'วันพ่อ',
    emoji: '💛',
    greeting: 'วันพ่อแห่งชาติ 5 ธันวาคม',
    dateSummary: '5 ธ.ค. (ธีมทำงาน 2 – 8 ธ.ค.)',
    btnPrimary:
      'bg-gradient-to-r from-yellow-500 to-amber-600 text-white hover:from-yellow-400 hover:to-amber-500 shadow-sm shadow-yellow-600/25 active:scale-[0.985]',
    pillActive:
      'bg-gradient-to-r from-yellow-500 to-amber-600 text-white border-yellow-500 shadow-sm shadow-yellow-600/20',
    brandIcon:
      'bg-gradient-to-br from-yellow-500 to-amber-600 text-white shadow-sm shadow-yellow-600/25',
    brandIconLarge:
      'bg-gradient-to-br from-yellow-400 to-amber-600 text-white shadow-lg shadow-amber-950/40 ring-1 ring-white/25',
    sidebarActive:
      'bg-gradient-to-r from-yellow-500 to-amber-600 text-white font-semibold shadow-sm shadow-yellow-600/25',
    notchPill:
      'bg-gradient-to-r from-yellow-500 to-amber-600 shadow-md shadow-yellow-600/35',
    heroDark:
      'bg-gradient-to-br from-[#2B1B03] via-[#713F12] to-[#B45309] border-yellow-700/60 text-white shadow-xl shadow-amber-950/50',
    heroLight:
      'bg-gradient-to-br from-[#A16207] via-[#CA8A04] to-[#D97706] border-yellow-500/40 text-white shadow-xl shadow-amber-900/20',
    lockAside:
      'bg-gradient-to-br from-[#2B1B03] via-[#713F12] to-[#B45309] border-yellow-800/50',
    pinDotDark: 'bg-yellow-400 border-yellow-400 scale-110 shadow-sm shadow-yellow-400/50',
    pinDotLight: 'bg-yellow-600 border-yellow-600 scale-110 shadow-sm shadow-yellow-600/40',
    bannerDark: 'bg-yellow-500/15 border-yellow-500/30 text-yellow-100',
    bannerLight: 'bg-yellow-50/90 border-yellow-200 text-amber-950',
    bannerIconDark: 'text-yellow-400',
    bannerIconLight: 'text-yellow-600',
    badgeDark: 'bg-yellow-500/20 border-yellow-500/35 text-yellow-200',
    badgeLight: 'bg-yellow-50 border-yellow-200 text-amber-800',
    swatch: '#EAB308',
  },
  christmas: {
    id: 'christmas',
    name: 'เทศกาลคริสต์มาส',
    shortName: 'คริสต์มาส',
    emoji: '🎄',
    greeting: 'Merry Christmas สุขสันต์วันคริสต์มาส',
    dateSummary: '25 ธ.ค. (ธีมทำงาน 22 – 28 ธ.ค.)',
    btnPrimary:
      'bg-gradient-to-r from-emerald-600 to-red-600 text-white hover:from-emerald-500 hover:to-red-500 shadow-sm shadow-emerald-700/30 active:scale-[0.985]',
    pillActive:
      'bg-gradient-to-r from-emerald-600 to-red-600 text-white border-emerald-600 shadow-sm shadow-emerald-700/25',
    brandIcon:
      'bg-gradient-to-br from-emerald-600 to-red-600 text-white shadow-sm shadow-emerald-700/30',
    brandIconLarge:
      'bg-gradient-to-br from-emerald-500 to-red-600 text-white shadow-lg shadow-emerald-950/50 ring-1 ring-white/25',
    sidebarActive:
      'bg-gradient-to-r from-emerald-600 to-red-600 text-white font-semibold shadow-sm shadow-emerald-700/25',
    notchPill:
      'bg-gradient-to-r from-emerald-600 to-red-600 shadow-md shadow-emerald-700/35',
    heroDark:
      'bg-gradient-to-br from-[#022C22] via-[#065F46] to-[#7F1D1D] border-emerald-800/60 text-white shadow-xl shadow-emerald-950/50',
    heroLight:
      'bg-gradient-to-br from-[#065F46] via-[#059669] to-[#B91C1C] border-emerald-500/40 text-white shadow-xl shadow-emerald-900/25',
    lockAside:
      'bg-gradient-to-br from-[#022C22] via-[#065F46] to-[#7F1D1D] border-emerald-900/50',
    pinDotDark: 'bg-emerald-400 border-emerald-400 scale-110 shadow-sm shadow-emerald-400/50',
    pinDotLight: 'bg-emerald-600 border-emerald-600 scale-110 shadow-sm shadow-emerald-600/40',
    bannerDark: 'bg-emerald-500/15 border-emerald-500/30 text-emerald-100',
    bannerLight: 'bg-emerald-50/90 border-emerald-200 text-emerald-950',
    bannerIconDark: 'text-emerald-400',
    bannerIconLight: 'text-emerald-600',
    badgeDark: 'bg-emerald-500/20 border-emerald-500/35 text-emerald-200',
    badgeLight: 'bg-emerald-50 border-emerald-200 text-emerald-800',
    swatch: '#059669',
  },
};

// Accurate Thai Lunar Calendar festival dates (2025-2030)
const LUNAR_FESTIVALS_BY_YEAR = {
  2025: [
    { id: 'chinese_new_year', start: '2025-01-29', end: '2025-01-29' },
    { id: 'makha_bucha', start: '2025-02-12', end: '2025-02-12' },
    { id: 'visakha_bucha', start: '2025-05-11', end: '2025-05-11' },
    { id: 'asarnha_khao_phansa', start: '2025-07-10', end: '2025-07-11' },
    { id: 'loy_krathong', start: '2025-11-05', end: '2025-11-05' },
  ],
  2026: [
    { id: 'chinese_new_year', start: '2026-02-17', end: '2026-02-17' },
    { id: 'makha_bucha', start: '2026-03-03', end: '2026-03-03' },
    { id: 'visakha_bucha', start: '2026-05-31', end: '2026-05-31' },
    { id: 'asarnha_khao_phansa', start: '2026-07-29', end: '2026-07-30' },
    { id: 'loy_krathong', start: '2026-11-24', end: '2026-11-24' },
  ],
  2027: [
    { id: 'chinese_new_year', start: '2027-02-06', end: '2027-02-06' },
    { id: 'makha_bucha', start: '2027-02-21', end: '2027-02-21' },
    { id: 'visakha_bucha', start: '2027-05-20', end: '2027-05-20' },
    { id: 'asarnha_khao_phansa', start: '2027-07-18', end: '2027-07-19' },
    { id: 'loy_krathong', start: '2027-11-13', end: '2027-11-13' },
  ],
  2028: [
    { id: 'chinese_new_year', start: '2028-01-26', end: '2028-01-26' },
    { id: 'makha_bucha', start: '2028-02-10', end: '2028-02-10' },
    { id: 'visakha_bucha', start: '2028-05-08', end: '2028-05-08' },
    { id: 'asarnha_khao_phansa', start: '2028-07-06', end: '2028-07-07' },
    { id: 'loy_krathong', start: '2028-11-02', end: '2028-11-02' },
  ],
  2029: [
    { id: 'chinese_new_year', start: '2029-02-13', end: '2029-02-13' },
    { id: 'makha_bucha', start: '2029-02-28', end: '2029-02-28' },
    { id: 'visakha_bucha', start: '2029-05-27', end: '2029-05-27' },
    { id: 'asarnha_khao_phansa', start: '2029-07-25', end: '2029-07-26' },
    { id: 'loy_krathong', start: '2029-11-21', end: '2029-11-21' },
  ],
  2030: [
    { id: 'chinese_new_year', start: '2030-02-03', end: '2030-02-03' },
    { id: 'makha_bucha', start: '2030-02-17', end: '2030-02-17' },
    { id: 'visakha_bucha', start: '2030-05-16', end: '2030-05-16' },
    { id: 'asarnha_khao_phansa', start: '2030-07-14', end: '2030-07-15' },
    { id: 'loy_krathong', start: '2030-11-10', end: '2030-11-10' },
  ],
};

function getFixedFestivalsForYear(year) {
  return [
    { id: 'new_year', start: `${year}-01-01`, end: `${year}-01-01` },
    { id: 'valentine', start: `${year}-02-14`, end: `${year}-02-14` },
    { id: 'songkran', start: `${year}-04-13`, end: `${year}-04-15` },
    { id: 'mothers_day', start: `${year}-08-12`, end: `${year}-08-12` },
    { id: 'halloween', start: `${year}-10-31`, end: `${year}-10-31` },
    { id: 'fathers_day', start: `${year}-12-05`, end: `${year}-12-05` },
    { id: 'christmas', start: `${year}-12-25`, end: `${year}-12-25` },
  ];
}

function parseIsoUtc(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

function addDaysIso(iso, deltaDays) {
  const ms = parseIsoUtc(iso) + deltaDays * 86400000;
  const d = new Date(ms);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(
    d.getUTCDate()
  ).padStart(2, '0')}`;
}

export function getThailandTodayIso(date = new Date()) {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Bangkok',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(date);
  } catch {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
}

export function getThaiFestivalStatus(date = new Date()) {
  const todayIso = getThailandTodayIso(date);
  const todayMs = parseIsoUtc(todayIso);
  const year = Number(todayIso.slice(0, 4));

  // Check previous, current, and next year to handle Dec 29..Jan 4 wraparound cleanly
  const events = [];
  for (const y of [year - 1, year, year + 1]) {
    events.push(...getFixedFestivalsForYear(y));
    if (LUNAR_FESTIVALS_BY_YEAR[y]) {
      events.push(...LUNAR_FESTIVALS_BY_YEAR[y]);
    }
  }

  let bestActive = null;
  let nextUpcoming = null;

  for (const ev of events) {
    const startMs = parseIsoUtc(ev.start);
    const endMs = parseIsoUtc(ev.end);
    const windowStartMs = startMs - WINDOW_DAYS * 86400000;
    const windowEndMs = endMs + WINDOW_DAYS * 86400000;

    if (todayMs >= windowStartMs && todayMs <= windowEndMs) {
      let distance = 0;
      let phase = 'during';
      let dayDelta = 0;
      if (todayMs < startMs) {
        dayDelta = Math.round((startMs - todayMs) / 86400000);
        distance = dayDelta;
        phase = 'before';
      } else if (todayMs > endMs) {
        dayDelta = Math.round((todayMs - endMs) / 86400000);
        distance = dayDelta;
        phase = 'after';
      }
      if (!bestActive || distance < bestActive.distance) {
        bestActive = {
          ...ev,
          distance,
          phase,
          dayDelta,
          windowStart: addDaysIso(ev.start, -WINDOW_DAYS),
          windowEnd: addDaysIso(ev.end, WINDOW_DAYS),
        };
      }
    } else if (windowStartMs > todayMs) {
      const daysUntilWindow = Math.round((windowStartMs - todayMs) / 86400000);
      const daysUntilFestival = Math.round((startMs - todayMs) / 86400000);
      if (!nextUpcoming || daysUntilFestival < nextUpcoming.daysUntilFestival) {
        nextUpcoming = {
          ...ev,
          theme: THAI_FESTIVAL_THEMES[ev.id],
          daysUntilWindow,
          daysUntilFestival,
          windowStart: addDaysIso(ev.start, -WINDOW_DAYS),
          windowEnd: addDaysIso(ev.end, WINDOW_DAYS),
        };
      }
    }
  }

  if (bestActive) {
    const theme = THAI_FESTIVAL_THEMES[bestActive.id] || THAI_FESTIVAL_THEMES.default;
    let statusText = theme.greeting;
    if (bestActive.phase === 'before') {
      statusText = `อีก ${bestActive.dayDelta} วันถึง${theme.name}`;
    } else if (bestActive.phase === 'after') {
      statusText = `ช่วง${theme.name} (+${bestActive.dayDelta} วัน)`;
    }
    return {
      todayIso,
      isFestivalActive: true,
      theme,
      activeEvent: bestActive,
      statusText,
      nextUpcoming,
    };
  }

  return {
    todayIso,
    isFestivalActive: false,
    theme: THAI_FESTIVAL_THEMES.default,
    activeEvent: null,
    statusText: 'ธีมปกติ (นอกช่วงเทศกาล ±3 วัน)',
    nextUpcoming,
  };
}

export const FESTIVAL_THEME_LIST = Object.values(THAI_FESTIVAL_THEMES);
