export const LANG_STORAGE_KEY = 'krittaya_language_v1';

const THAI_MONTHS_SHORT = [
  'ม.ค.',
  'ก.พ.',
  'มี.ค.',
  'เม.ย.',
  'พ.ค.',
  'มิ.ย.',
  'ก.ค.',
  'ส.ค.',
  'ก.ย.',
  'ต.ค.',
  'พ.ย.',
  'ธ.ค.',
];

const EN_MONTHS_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

export function formatLocalizedDate(dateStr, lang = 'th') {
  if (!dateStr) return '-';
  const parts = String(dateStr).split('-');
  if (parts.length !== 3) return String(dateStr);
  const yearNum = parseInt(parts[0], 10);
  const monthIdx = parseInt(parts[1], 10) - 1;
  const dayNum = parseInt(parts[2], 10);
  if (isNaN(yearNum) || isNaN(monthIdx) || isNaN(dayNum)) return String(dateStr);

  if (lang === 'en') {
    return `${dayNum} ${EN_MONTHS_SHORT[monthIdx] || parts[1]} ${yearNum}`;
  }
  const beYear = yearNum + 543;
  return `${dayNum} ${THAI_MONTHS_SHORT[monthIdx] || parts[1]} ${beYear}`;
}

export const TRANSLATIONS = {
  th: {
    // Navigation & Global
    appTitle: 'สมุดหนี้ & หารค่าใช้จ่าย',
    nav_admin: 'ผู้ดูแลระบบ',
    nav_admin_mobile: 'แอดมิน',
    nav_dashboard: 'ภาพรวม',
    nav_people: 'รายชื่อหนี้',
    nav_scan: 'สแกนสลิป',
    nav_bar: 'หารค่าใช้จ่าย',
    nav_bar_mobile: 'หารค่าใช้จ่าย',
    nav_subscriptions: 'ค่าบริการรายเดือน',
    nav_subscriptions_mobile: 'รายเดือน',
    nav_history: 'ประวัติโอน',
    nav_trash: 'ถังขยะ',
    nav_sync: 'ตั้งค่า',
    btn_add_debt: 'บันทึกหนี้',
    btn_sync: 'ซิงค์ข้อมูล',
    btn_syncing: 'กำลังซิงค์',
    btn_synced: 'ซิงค์แล้ว',
    btn_logout: 'ออกจากระบบ',
    btn_my_qr: 'QR ของฉัน',
    btn_put_owner_qr: 'ใส่ QR เจ้าของ',
    btn_accounts: 'เลขบัญชี',
    open_nav_aria: 'เปิดเมนูนำทาง',
    close_nav_aria: 'ปิดเมนูนำทาง',
    menu_title: 'บัญชีผู้ใช้ทั่วไป',
    viewing_user_banner: 'กำลังดูข้อมูลของ:',
    back_to_admin: 'กลับหน้า Admin',

    // Auth Screen
    auth_login_tab: 'เข้าสู่ระบบ',
    auth_register_tab: 'สมัครสมาชิก',
    auth_forgot_tab: 'ลืมรหัสผ่าน',
    auth_subtitle: 'เข้าสู่ระบบด้วยชื่อผู้ใช้ อีเมล หรือเบอร์โทรศัพท์ (ข้อมูลแยกส่วนตัวต่อบัญชี)',
    auth_identifier_label: 'ชื่อผู้ใช้ อีเมล หรือเบอร์โทรศัพท์',
    auth_password_label: 'รหัสผ่าน',
    auth_remember: 'จดจำการเข้าระบบ',
    auth_forgot_link: 'ลืมรหัสผ่าน?',
    auth_submit_login: 'เข้าสู่ระบบ',
    auth_submit_register: 'สมัครสมาชิกและเข้าใช้งาน',

    // Overview & Person Balance
    overview_summary_title: 'สรุปรายบุคคล / ภาพรวมทั้งหมด',
    they_owe_us: 'ยอดรอรับคืน (ลูกหนี้)',
    we_owe_them: 'ยอดรอจ่ายคืน (เจ้าหนี้)',
    settled_up: 'ชำระครบแล้ว',
    lent_label: 'ให้ยืม',
    repaid_label: 'รับคืน/ต้องจ่าย',
    net_balance_label: 'ยอดคงค้างสุทธิ',
    no_records: 'ยังไม่มีรายการในสมุด',

    // Sort options
    sort_latest: 'ล่าสุด',
    sort_az: 'ก-ฮ',
    sort_za: 'ฮ-ก',
    sort_newest: 'ใหม่',
    sort_oldest: 'เก่า',

    // People & History
    people_title: 'รายชื่อบัญชีหนี้',
    people_search_placeholder: 'ค้นหาชื่อ ชื่อเล่น หรือหมายเหตุ',
    people_filter_all: 'ทั้งหมด',
    people_filter_i_owe: 'รอจ่ายคืน',
    people_filter_owed_to_me: 'รอรับคืน',
    people_filter_settled: 'ชำระครบแล้ว',
    people_empty: 'ไม่พบรายชื่อ',
    people_empty_sub: 'ลองเปลี่ยนตัวกรอง หรือกด "+ บันทึกหนี้" ด้านบนเพื่อเพิ่มรายการแรก',
    history_title: 'ประวัติธุรกรรมและหนี้',
    history_search_placeholder: 'ค้นหาชื่อ เลขที่อ้างอิง หรือธนาคาร',
    history_range_all: 'ทุกช่วงเวลา',
    history_range_this_month: 'เดือนนี้',
    history_range_last_month: 'เดือนก่อน',
    history_everyone: 'ทุกคน',
    history_filter_all: 'ทั้งหมด',
    history_filter_out: 'โอนออก',
    history_filter_in: 'โอนเข้า',
    history_filter_debt: 'บันทึกหนี้',
    history_filter_proxy: 'โอนผ่านบัญชีคนอื่น',
    history_empty: 'ไม่พบรายการที่ตรงกับตัวกรอง',

    // Logout Confirm
    logout_confirm_title: 'ต้องการออกจากระบบหรือไม่?',
    logout_confirm_desc: 'คุณต้องการออกจากบัญชี {name} ใช่หรือไม่?',

    // Settings Categories & Items
    settings_group_personal: 'ข้อมูลบุคคล',
    settings_group_account: 'ข้อมูลบัญชีและการรับเงิน',
    settings_group_admin: 'ระบบและการเชื่อมต่อ (สำหรับผู้ดูแลระบบ)',
    settings_group_access: 'การเข้าใช้งาน',

    settings_security_title: 'บัญชีและความปลอดภัย',
    settings_security_sub: 'ชื่อผู้ใช้, อีเมล, เบอร์โทรศัพท์, เปลี่ยนรหัสผ่าน และล้างข้อมูล',

    settings_language_title: 'ภาษา / Language',
    settings_language_sub: 'สลับภาษาแสดงผลระหว่างภาษาไทยและภาษาอังกฤษ',
    lang_th: 'ไทย',
    lang_en: 'EN',

    settings_appearance_title: 'โหมดการแสดงผล',
    settings_appearance_sub: 'ตามเครื่อง, สว่าง, มืด หรืออัตโนมัติตามพระอาทิตย์ตก',
    theme_mode_system: 'ตามเครื่อง (Auto)',
    theme_mode_light: 'โหมดสว่าง',
    theme_mode_dark: 'โหมดมืด',
    theme_mode_sunset: 'อัตโนมัติ (พระอาทิตย์ตก)',
    theme_system_desc: 'ปรับตามการตั้งค่าเครื่องอัตโนมัติ',
    theme_light_desc: 'ใช้ธีมสว่างตลอดเวลา',
    theme_dark_desc: 'ใช้ธีมมืดตลอดเวลา',
    theme_sunset_desc: 'สลับตามเวลาพระอาทิตย์ขึ้น-ตก ({sunrise} - {sunset})',

    settings_festival_title: 'ธีมเทศกาลปฏิทินไทย',
    settings_festival_sub: 'เปลี่ยนธีมอัตโนมัติตามวันเทศกาล (±3 วัน)',
    settings_owner_qr_title: 'QR รับเงินของฉัน',
    settings_owner_qr_sub: 'อัปโหลดหรือดู QR Code สำหรับรับโอนเงิน',
    settings_accounts_title: 'สมุดเลขบัญชีธนาคาร',
    settings_accounts_sub: 'จัดการและคัดลอกเลขบัญชีธนาคารที่ใช้ประจำ',

    settings_admin_console_title: 'จัดการผู้ใช้ทั้งหมด (Admin)',
    settings_admin_console_sub: 'ดูภาพรวมและแก้ไขข้อมูลทุก User ในระบบ',
    settings_slip_api_title: 'ตรวจสลิปกับธนาคาร',
    settings_slip_api_sub: 'เชื่อมต่อ SlipOK หรือ EasySlip (เฉพาะ Admin)',
    settings_sync_title: 'ซิงค์และสำรองข้อมูล',
    settings_sync_sub: 'ซิงค์มือถือ ↔ คอม และไฟล์สำรอง JSON',
    settings_line_title: 'LINE MINI App & แจ้งเตือน',
    settings_line_sub: 'สแกนสลิปใน LINE และแจ้งเตือนเข้าแชท',
    settings_logout_sub: 'ออกจากบัญชี {name} และกลับไปหน้าเข้าสู่ระบบ',

    badge_saved: 'บันทึกแล้ว',
    badge_not_set: 'ยังไม่ใส่',
    badge_configured: 'ตั้งค่าแล้ว',
    badge_unconfigured: 'ยังไม่ตั้งค่า',

    // Trash
    trash_title: 'ถังขยะ ({count})',
    trash_empty: 'ยังไม่มีรายการหรือรายชื่อในถังขยะ',
    trash_restore: 'กู้คืน',
    trash_delete_forever: 'ลบถาวร',

    // Common
    back: 'ย้อนกลับ',
    save: 'บันทึก',
    cancel: 'ยกเลิก',
    close: 'ปิด',
  },
  en: {
    // Navigation & Global
    appTitle: 'Debt & Expense Split Ledger',
    nav_admin: 'Admin Console',
    nav_admin_mobile: 'Admin',
    nav_dashboard: 'Overview',
    nav_people: 'People Ledger',
    nav_scan: 'Scan Slip',
    nav_bar: 'Split Expenses',
    nav_bar_mobile: 'Split',
    nav_subscriptions: 'Subscriptions',
    nav_subscriptions_mobile: 'Monthly',
    nav_history: 'History',
    nav_trash: 'Trash',
    nav_sync: 'Settings',
    btn_add_debt: 'Add Debt',
    btn_sync: 'Sync',
    btn_syncing: 'Syncing...',
    btn_synced: 'Synced',
    btn_logout: 'Log Out',
    btn_my_qr: 'My QR',
    btn_put_owner_qr: 'Set Owner QR',
    btn_accounts: 'Bank Accounts',
    open_nav_aria: 'Open navigation menu',
    close_nav_aria: 'Close navigation menu',
    menu_title: 'Navigation',
    viewing_user_banner: 'Viewing ledger:',
    back_to_admin: 'Back to Admin',

    // Auth Screen
    auth_login_tab: 'Sign In',
    auth_register_tab: 'Sign Up',
    auth_forgot_tab: 'Forgot Password',
    auth_subtitle: 'Sign in with Username, Email or Phone (isolated ledger per account)',
    auth_identifier_label: 'Username / Email / Phone',
    auth_password_label: 'Password',
    auth_remember: 'Remember login',
    auth_forgot_link: 'Forgot password?',
    auth_submit_login: 'Sign in',
    auth_submit_register: 'Create Account',

    // Overview & Person Balance
    overview_summary_title: 'Account Summary / Overview',
    they_owe_us: 'Owes you',
    we_owe_them: 'You owe',
    settled_up: 'All settled',
    lent_label: 'Lent',
    repaid_label: 'Must Return',
    net_balance_label: 'Net Balance',
    no_records: 'No records yet',

    // Sort options
    sort_latest: 'Latest',
    sort_az: 'A-Z',
    sort_za: 'Z-A',
    sort_newest: 'Newest',
    sort_oldest: 'Oldest',

    // People & History
    people_title: 'People Ledger',
    people_search_placeholder: 'Search name, nickname, note... (Press Enter)',
    people_filter_all: 'All',
    people_filter_i_owe: 'You owe',
    people_filter_owed_to_me: 'Owes you',
    people_filter_settled: 'Settled',
    people_empty: 'No people found',
    people_empty_sub: 'Try changing the filter or click "+ Add Debt" above to add your first record',
    history_title: 'Transfer & Debt History',
    history_search_placeholder: 'Search name, Ref, bank... (Press Enter)',
    history_range_all: 'All time',
    history_range_this_month: 'This month',
    history_range_last_month: 'Last month',
    history_everyone: 'Everyone',
    history_filter_all: 'All',
    history_filter_out: 'Transfer Out',
    history_filter_in: 'Transfer In',
    history_filter_debt: 'Debt Entry',
    history_filter_proxy: 'Proxy Transfer',
    history_empty: 'No matching records found',

    // Logout Confirm
    logout_confirm_title: 'Log out of your account?',
    logout_confirm_desc: 'Are you sure you want to sign out of {name}?',

    // Settings Categories & Items
    settings_group_personal: 'Personal',
    settings_group_account: 'Account & Payments',
    settings_group_admin: 'System & Integrations (Admin Only)',
    settings_group_access: 'Session',

    settings_security_title: 'Account & Security',
    settings_security_sub: 'Username, Email, Phone, Change Password & Reset',

    settings_language_title: 'Language / ภาษา',
    settings_language_sub: 'Switch interface language between Thai and English',
    lang_th: 'ไทย',
    lang_en: 'EN',

    settings_appearance_title: 'Appearance Theme',
    settings_appearance_sub: 'Follow device, Light, Dark, or Auto at sunset',
    theme_mode_system: 'System (Device)',
    theme_mode_light: 'Light Mode',
    theme_mode_dark: 'Dark Mode',
    theme_mode_sunset: 'Auto (Sunset)',
    theme_system_desc: 'Follow device dark or light appearance',
    theme_light_desc: 'Always use light appearance',
    theme_dark_desc: 'Always use dark appearance',
    theme_sunset_desc: 'Auto by Thailand sun ({sunrise} - {sunset})',

    settings_festival_title: 'Thai Festival Themes',
    settings_festival_sub: 'Auto-theme around Thai holidays (±3 days)',
    settings_owner_qr_title: 'My Payment QR',
    settings_owner_qr_sub: 'Upload or view your receiving QR Code',
    settings_accounts_title: 'Bank Account Book',
    settings_accounts_sub: 'Manage and copy your saved bank account numbers',

    settings_admin_console_title: 'Manage All Users (Admin)',
    settings_admin_console_sub: 'Inspect overview and edit every user account',
    settings_slip_api_title: 'Bank Slip Verification API',
    settings_slip_api_sub: 'Connect SlipOK or EasySlip (Admin only)',
    settings_sync_title: 'Cloud Sync & Backup',
    settings_sync_sub: 'Phone ↔ PC sync and JSON export/import',
    settings_line_title: 'LINE MINI App & Alerts',
    settings_line_sub: 'Scan slips in LINE and send chat alerts',
    settings_logout_sub: 'Sign out of {name} and return to login screen',

    badge_saved: 'Saved',
    badge_not_set: 'Not set',
    badge_configured: 'Configured',
    badge_unconfigured: 'Not set',

    // Trash
    trash_title: 'Trash ({count})',
    trash_empty: 'No deleted records or contacts in Trash',
    trash_restore: 'Restore',
    trash_delete_forever: 'Delete forever',

    // Common
    back: 'Back',
    save: 'Save',
    cancel: 'Cancel',
    close: 'Close',
  },
};

export function createTranslator(lang = 'th') {
  const dict = TRANSLATIONS[lang] || TRANSLATIONS.th;
  return (key, vars = null) => {
    let text = dict[key] ?? TRANSLATIONS.th[key] ?? key;
    if (vars && typeof vars === 'object') {
      Object.entries(vars).forEach(([k, v]) => {
        text = text.replaceAll(`{${k}}`, String(v ?? ''));
      });
    }
    return text;
  };
}
