// Comprehensive Thai -> English system UI dictionary for full English mode.
// Only exact system UI phrases & prefixes are translated; user-entered data (names, notes, amounts) is never altered.

const EXACT_TH_TO_EN = {
  // Global & Navigation
  'กลับไปรายชื่อ': 'Back to People',
  'กลับไปรายชื่อทั้งหมด': 'Back to All People',
  'ทุกเดือน (1 ปีล่าสุด)': 'All months (past 1 year)',
  'เพิ่มวันครบชำระ': 'Set due date',
  'ตั้งวันครบชำระ': 'Set due date',
  'แก้ไขรายชื่อ': 'Edit Contact',
  'ลบรายชื่อ': 'Delete Contact',
  'ปักหมุด': 'Pin',
  'เลิกปักหมุด': 'Unpin',
  'บันทึกการเปลี่ยนแปลง': 'Save Changes',
  'บันทึกเลขบัญชี': 'Save Bank Account',
  'อัปเดตเลขบัญชี': 'Update Bank Account',
  'ยกเลิก': 'Cancel',
  'ปิด': 'Close',
  'ย้อนกลับ': 'Back',
  'กลับ': 'Back',
  'ยืนยัน': 'Confirm',
  'บันทึก': 'Save',
  'ลบ': 'Delete',
  'แก้ไข': 'Edit',
  'คัดลอก': 'Copy',
  'กู้คืน': 'Restore',
  'ลบถาวร': 'Delete Forever',
  'ล้างถังขยะทั้งหมด': 'Empty Trash',
  'ถังขยะ': 'Trash',

  // Auth Screen
  'รีเซ็ตรหัสผ่านทางอีเมล': 'Reset Password via Email',
  'กรอกอีเมลที่สมัครไว้เพื่อรับรหัสยืนยัน 6 หลัก': 'Enter your registered email to receive a 6-digit OTP code',
  'อีเมล': 'Email',
  'กำลังส่ง...': 'Sending...',
  'ส่งรหัสยืนยันไปที่อีเมล': 'Send Verification Code',
  'ชื่อ-นามสกุล (เจ้าของสมุด)': 'Full Name (Ledger Owner)',
  'ชื่อผู้ใช้ (Username)': 'Username',
  'เบอร์โทรศัพท์': 'Phone Number',
  'ยืนยันรหัสผ่าน': 'Confirm Password',
  'รหัสผ่าน': 'Password',
  'รหัสผ่านใหม่': 'New Password',
  'ยืนยันรหัสผ่านใหม่': 'Confirm New Password',
  'อย่างน้อย 6 ตัว': 'At least 6 characters',
  'กรอกซ้ำอีกครั้ง': 'Re-enter password',
  'เข้าสู่ระบบ': 'Sign In',
  'สมัครสมาชิก': 'Sign Up',
  'ลืมรหัสผ่าน': 'Forgot Password',
  'ลืมรหัสผ่าน?': 'Forgot password?',
  'จดจำการเข้าระบบ': 'Remember login',

  // Scan Slip Tab
  'สแกนสลิปธนาคาร': 'Scan Bank Slip',
  'สแกนสลิป & บันทึกโอนเงิน': 'Scan Slip & Record Transfer',
  'อัปโหลดภาพสลิป': 'Upload Slip Image',
  'แตะเพื่อแนบภาพสลิปโอนเงิน': 'Tap to attach a bank transfer slip',
  'รองรับสลิปทุกธนาคารไทยที่มี QR Code': 'Supports all Thai bank slips with QR Code',
  'ประเภทรายการโอน': 'Transfer Type',
  'เราโอนออกให้คนอื่น': 'We Transferred Out',
  'คนอื่นโอนเข้ามาให้': 'Received Transfer In',
  'ชื่อบัญชีผู้โอน': 'Sender Account Name',
  'ชื่อบัญชีปลายทาง': 'Recipient Account Name',
  'ระบุชื่อปลายทาง': 'Enter recipient name',
  'ระบุชื่อผู้โอน': 'Enter sender name',
  'ยอดเงิน (บาท)': 'Amount (THB)',
  'เลขอ้างอิง (Ref)': 'Reference No. (Ref)',
  'จาก QR': 'From QR',
  'วันที่โอน': 'Transfer Date',
  'เวลาโอน': 'Transfer Time',
  'ธนาคาร (เรียงตามความนิยมในไทย)': 'Bank (Sorted by popularity in Thailand)',
  'เลือกธนาคาร...': 'Select bank...',
  'ชื่อเล่นอีกฝ่าย': 'Counterparty Nickname',
  'ระบุชื่อเล่นอีกฝ่าย': 'Enter nickname',
  'หมายเหตุ': 'Note',
  'ระบุหมายเหตุ': 'Enter note',
  'บันทึกเข้าในรายชื่อของ (กันสร้างชื่อซ้ำ)': 'Save under contact (avoid duplicates)',
  'ใช้ชื่อตามช่องด้านบน (สร้างรายชื่อใหม่)': 'Use name from field above (new contact)',
  'ช่องทางชำระเงิน': 'Payment Method',
  'โอนเงิน': 'Bank Transfer',
  'เงินสด': 'Cash',
  'บันทึกรายการและอัปเดตยอดหนี้': 'Save & Update Debt Balance',
  'กำลังบันทึกรายการ...': 'Saving record...',
  'กรอกข้อมูลเองโดยไม่แนบสลิป': 'Enter manually without slip',
  'ซ่อนฟอร์มกรอกเอง': 'Hide manual form',
  'กำลังตรวจสอบสลิป...': 'Verifying slip...',
  'สแกนสลิปใหม่': 'Scan Another Slip',
  'ลบรูปสลิป': 'Remove Slip',

  // Manual Debt Modal & Offset Modal
  'บันทึกหนี้ใหม่': 'Add New Debt',
  'เขาติดเรา (เราให้ยืม / ออกให้ก่อน)': 'They owe you (Lent / Paid first)',
  'เราติดเขา (เรายืมมา / เขายังไม่ได้คืน)': 'You owe them (Borrowed)',
  'ชื่อบุคคล': 'Person Name',
  'ชื่อจริง (ไม่บังคับ)': 'Full Name (optional)',
  'ชื่อเล่น': 'Nickname',
  'ระบุชื่อจริง...': 'Enter full name...',
  'ระบุชื่อเล่น': 'Enter nickname',
  'ธนาคาร (ไม่บังคับ)': 'Bank (optional)',
  '-- เลือกธนาคาร --': '-- Select Bank --',
  'เลขบัญชี / พร้อมเพย์': 'Account No. / PromptPay',
  'ล้างเลขบัญชี': 'Clear Account',
  'วันครบกำหนดชำระ': 'Due Date',
  '+7 วัน': '+7 Days',
  '+15 วัน': '+15 Days',
  '+30 วัน': '+30 Days',
  'สิ้นเดือน': 'End of Month',
  'ล้างวันที่': 'Clear Date',
  'หมายเหตุประจำตัว...': 'Personal note...',
  'วันที่': 'Date',
  'เวลา': 'Time',
  'บันทึกยอดหนี้': 'Save Debt Entry',
  'หักค่าใช้จ่ายแทนคืนเงิน': 'Offset Expense as Repayment',
  'เขาจ่ายแทนเรา (ลดยอดที่เขาติดเรา)': 'They paid for us (Reduces what they owe)',
  'เราจ่ายแทนเขา (ลดยอดที่เราติดเขา)': 'We paid for them (Reduces what we owe)',
  'หมวดค่าใช้จ่าย': 'Expense Category',
  'ค่าอาหาร': 'Food',
  'ค่าเหล้า': 'Alcohol',
  'ค่าน้ำ': 'Drinks',
  'ค่าชุด': 'Clothes',
  'ค่าอื่นๆ': 'Other',
  'บันทึกการหักค่าใช้จ่าย': 'Save Expense Offset',

  // Bank Accounts Modal
  'สมุดบันทึกเลขบัญชีธนาคาร': 'Bank Account Book',
  'เก็บเลขบัญชี / พร้อมเพย์ และซิงค์อัตโนมัติข้ามเครื่อง': 'Save bank / PromptPay numbers and sync across devices',
  'บัญชีของเรา': 'My Account',
  'บัญชีคนอื่น': "Other's Account",
  'ธนาคาร / พร้อมเพย์': 'Bank / PromptPay',
  'เลขบัญชี / เบอร์พร้อมเพย์': 'Account No. / PromptPay',
  'ชื่อเจ้าของบัญชี': 'Account Holder Name',
  'หมายเหตุ (ไม่บังคับ)': 'Note (optional)',
  'ยังไม่มีเลขบัญชีที่บันทึกไว้': 'No saved bank accounts yet',

  // Bar Split / Expense Split Tab
  'หารค่าใช้จ่าย': 'Split Expenses',
  'สร้างวงหารค่าใช้จ่าย': 'Create Expense Split Group',
  'สร้างวงหารใหม่': 'New Split Group',
  'แยกรายการค่าใช้จ่าย': 'Expense Items',
  'มิกเซอร์': 'Mixer',
  'น้ำแข็ง': 'Ice',
  'เบียร์': 'Beer',
  'ค็อกเทล': 'Cocktail',
  'บัคเก็ต': 'Bucket',
  'อื่นๆ (ระบุ)': 'Other (Specify)',
  'เพิ่มรายการ': 'Add Item',
  'ใครกินรายการนี้บ้าง? (หารเฉพาะคนที่เลือก)': 'Who shared this item? (Split among selected)',
  'เลือกทุกคน': 'Select All',
  'ยังไม่มีรายการในวงนี้': 'No items in this group yet',
  'เลือกหมวด ใส่ราคาและจำนวน แล้วกด "+ เพิ่มรายการ"': 'Pick a category, enter price & qty, then tap "+ Add Item"',
  'รายชื่อคนในวง & ยอดที่ต้องจ่ายแยกคน': 'Members & Per-Person Breakdown',
  'เพิ่มชื่อคนในวง (เช่น บอล, มิ้นท์, โอม)...': 'Add member name (e.g. Ball, Mint)...',
  'เพิ่มคน': 'Add',
  'ลบกลุ่มนี้': 'Delete Group',
  'คัดลอกสรุป': 'Copy Summary',
  'ส่งออก PDF': 'Export PDF',
  'สลิปที่แนบไว้': 'Attached Slips',
  'แนบสลิป': 'Attach Slip',
  'QR Code คนออกค่าเหล้าก่อน': 'Main Collector Payment QR',
  'ชื่อคนที่ออกค่าเหล้าก่อน': 'Main Collector / Payer Name',
  'ชื่อร้าน / ชื่อวง': 'Venue / Group Name',
  'จำนวนคน': 'Number of People',
  'สร้างวงหาร': 'Create Group',
  'โอนแล้ว': 'Paid',
  'ยังไม่จ่าย': 'Unpaid',
  'เลี้ยงให้': 'treats',
  'มีคนเลี้ยง': 'Treated',
  'กลับไปรายการทั้งหมด': 'Back to All Groups',
  'บิลรวมทั้งหมด': 'Summary PDF',

  // Settings & Sync
  'ยืนยันการล้างข้อมูลทั้งหมด': 'Confirm Reset All Data',
  'รายชื่อและประวัติการโอนทั้งหมดในเครื่องจะถูกลบออกทั้งหมด ยืนยันหรือไม่?':
    'All contacts and transaction history on this device will be permanently cleared. Continue?',
  'ยืนยันล้างข้อมูล': 'Confirm Reset',
  'ออกจากระบบ': 'Log Out',
  'ตั้งค่า': 'Settings',
  'ผู้ดูแลระบบ': 'Admin Console',
  'ภาพรวม': 'Overview',
  'รายชื่อหนี้': 'People Ledger',
  'สแกนสลิป': 'Scan Slip',
  'สมัครพรีรายเดือน': 'Subscriptions',
  'ประวัติโอน': 'History',
  'บันทึกหนี้': 'Add Debt',
};

const PATTERN_TH_TO_EN = [
  [/^บัญชีที่บันทึกไว้ \((\d+)\)$/, 'Saved Accounts ($1)'],
  [/^รายชื่อคนในวง & ยอดที่ต้องจ่ายแยกคน \((\d+) คน\)$/, 'Members & Per-Person Split ($1 people)'],
  [/^ทุกคน \((\d+)\)$/, 'Everyone ($1)'],
  [/^ครบกำหนด (.+)$/, 'Due $1'],
  [/^โอนแล้ว \((\d+) คน · รวม ฿(.+)\)$/, 'Paid ($1 ppl · Total ฿$2)'],
  [/^คงเหลือที่ยังไม่ได้จ่าย ฿(.+)$/, 'Remaining unpaid ฿$1'],
  [/^ยังไม่จ่าย (\d+) คน \(฿(.+)\)/, 'Unpaid $1 ppl (฿$2)'],
  [/^เฉลี่ย ฿(.+)\/คน$/, 'Avg ฿$1/person'],
  [/^ใช้ QR ของฉัน \((.+)\)$/, 'Use My QR ($1)'],
  [/^เลือกรายชื่อที่มีอยู่แล้ว \((\d+) คน\)$/, 'Choose existing contact ($1)'],
  [/^เลือกรายชื่อ \((\d+) คน\)$/, 'Select Contact ($1)'],
  [/^ถังขยะ \((\d+)\)$/, 'Trash ($1)'],
  [/^ลบรายการ "(.+)" แล้ว$/, 'Deleted "$1"'],
  [/^บันทึกเลขบัญชี "(.+)" เรียบร้อยแล้ว$/, 'Saved bank account "$1"'],
  [/^อัปเดตเลขบัญชีเรียบร้อยแล้ว$/, 'Bank account updated'],
  [/^บันทึกรายการของ (.+) เรียบร้อยแล้ว$/, 'Saved transaction for $1'],
  [/^บันทึกยอดหนี้ของ (.+) สำเร็จ$/, 'Saved debt entry for $1'],
  [/^ซิงค์ขึ้น Cloud เรียบร้อย$/, 'Synced to Cloud'],
  [/^อัปเดตข้อมูลจาก Cloud แล้ว$/, 'Updated from Cloud'],
  [/^เปลี่ยนรหัสผ่านใหม่เรียบร้อยแล้ว$/, 'Password changed successfully'],
  [/^กรุณาระบุจำนวนเงินที่มากกว่า 0$/, 'Please enter an amount greater than 0'],
  [/^กรุณาระบุชื่อเจ้าของบัญชีและเลขบัญชี$/, 'Please enter account holder name and account number'],
  [/^รหัสผ่านเดิมไม่ถูกต้อง$/, 'Current password is incorrect'],
  [/^รหัสผ่านใหม่ต้องมีอย่างน้อย 6 ตัวอักษร$/, 'New password must be at least 6 characters'],
  [/^ยืนยันรหัสผ่านใหม่ไม่ตรงกัน$/, 'New passwords do not match'],
];

export function translateSystemText(text, lang = 'th') {
  if (lang !== 'en' || typeof text !== 'string') return text;
  const trimmed = text.trim();
  if (!trimmed) return text;
  if (EXACT_TH_TO_EN[trimmed]) {
    return text.replace(trimmed, EXACT_TH_TO_EN[trimmed]);
  }
  for (const [re, replacement] of PATTERN_TH_TO_EN) {
    if (re.test(trimmed)) {
      return text.replace(trimmed, trimmed.replace(re, replacement));
    }
  }
  return text;
}

const origTextNodes = new Set();
const origTextMap = new WeakMap();
const origAttrEls = new Set();
const origAttrMap = new WeakMap();

/**
 * Safely translates remaining static Thai system UI text nodes & placeholders in the DOM
 * when English mode is active, without touching user-entered input values or custom data.
 */
export function translateDomToEnglish(rootEl) {
  if (!rootEl || typeof document === 'undefined') return;

  const elems = rootEl.querySelectorAll('[placeholder], [title], [aria-label]');
  elems.forEach((el) => {
    for (const attr of ['placeholder', 'title', 'aria-label']) {
      const val = el.getAttribute(attr);
      if (val && /[\u0E00-\u0E7F]/.test(val)) {
        const next = translateSystemText(val, 'en');
        if (next !== val) {
          const saved = origAttrMap.get(el) || {};
          if (!(attr in saved)) {
            saved[attr] = val;
            origAttrMap.set(el, saved);
            origAttrEls.add(el);
          }
          el.setAttribute(attr, next);
        }
      }
    }
  });

  const walker = document.createTreeWalker(rootEl, NodeFilter.SHOW_TEXT);
  let node;
  while ((node = walker.nextNode())) {
    const parent = node.parentElement;
    if (!parent) continue;
    const tag = parent.tagName;
    if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'TEXTAREA' || tag === 'INPUT') continue;
    const val = node.nodeValue;
    if (!val || !/[\u0E00-\u0E7F]/.test(val)) continue;
    const next = translateSystemText(val, 'en');
    if (next !== val) {
      if (!origTextMap.has(node)) {
        origTextMap.set(node, val);
        origTextNodes.add(node);
      }
      node.nodeValue = next;
    }
  }
}

export function restoreDomFromEnglish() {
  origTextNodes.forEach((node) => {
    const orig = origTextMap.get(node);
    if (orig !== undefined && node.isConnected) {
      node.nodeValue = orig;
    }
    origTextMap.delete(node);
  });
  origTextNodes.clear();

  origAttrEls.forEach((el) => {
    const saved = origAttrMap.get(el);
    if (saved && el.isConnected) {
      Object.entries(saved).forEach(([attr, val]) => {
        el.setAttribute(attr, val);
      });
    }
    origAttrMap.delete(el);
  });
  origAttrEls.clear();
}
