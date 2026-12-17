import React, { useState } from 'react';
import { Building2 } from 'lucide-react';
import { BANK_ICON_DATA_URLS } from './bankIconsData';

// Ordered by real-world popularity in Thailand, using real Thai bank PNG logos
export const THAI_BANK_LIST = [
  { code: '004', abbr: 'KBANK', name: 'ธนาคารกสิกรไทย (KBANK)', bg: '#138F2D', fg: '#FFFFFF', short: 'K', logo: BANK_ICON_DATA_URLS.KBANK },
  { code: '004', abbr: 'MAKE', name: 'MAKE by KBank (ธนาคารกสิกรไทย)', bg: '#00B14F', fg: '#FFFFFF', short: 'MK', logo: BANK_ICON_DATA_URLS.KBANK },
  { code: '014', abbr: 'SCB', name: 'ธนาคารไทยพาณิชย์ (SCB)', bg: '#4E2A84', fg: '#FFFFFF', short: 'SCB', logo: BANK_ICON_DATA_URLS.SCB },
  { code: '006', abbr: 'KTB', name: 'ธนาคารกรุงไทย (KTB)', bg: '#1BA5E1', fg: '#FFFFFF', short: 'KTB', logo: BANK_ICON_DATA_URLS.KTB },
  { code: '002', abbr: 'BBL', name: 'ธนาคารกรุงเทพ (BBL)', bg: '#1E4598', fg: '#FFFFFF', short: 'BBL', logo: BANK_ICON_DATA_URLS.BBL },
  { code: '030', abbr: 'GSB', name: 'ธนาคารออมสิน (GSB)', bg: '#EB198D', fg: '#FFFFFF', short: 'GSB', logo: BANK_ICON_DATA_URLS.GSB },
  { code: '025', abbr: 'BAY', name: 'ธนาคารกรุงศรีอยุธยา (BAY)', bg: '#FEC43B', fg: '#3A2B00', short: 'BAY', logo: BANK_ICON_DATA_URLS.BAY },
  { code: '011', abbr: 'ttb', name: 'ทีเอ็มบีธนชาต (ttb)', bg: '#0050F0', fg: '#FFFFFF', short: 'ttb', logo: BANK_ICON_DATA_URLS.TTB },
  { code: '034', abbr: 'BAAC', name: 'ธนาคารเพื่อการเกษตรและสหกรณ์การเกษตร (ธ.ก.ส.)', bg: '#4B9B1D', fg: '#FFFFFF', short: 'ธกส', logo: BANK_ICON_DATA_URLS.BAAC },
  { code: '033', abbr: 'GHB', name: 'ธนาคารอาคารสงเคราะห์ (ธอส.)', bg: '#F58523', fg: '#FFFFFF', short: 'ธอส', logo: BANK_ICON_DATA_URLS.GHB },
  { code: '069', abbr: 'KKP', name: 'ธนาคารเกียรตินาคินภัทร (KKP)', bg: '#594F74', fg: '#FFFFFF', short: 'KKP', logo: BANK_ICON_DATA_URLS.KKP },
  { code: '024', abbr: 'UOB', name: 'ธนาคารยูโอบี (UOB)', bg: '#0B3979', fg: '#FFFFFF', short: 'UOB', logo: BANK_ICON_DATA_URLS.UOB },
  { code: '022', abbr: 'CIMB', name: 'ธนาคารซีไอเอ็มบี ไทย (CIMB)', bg: '#7E2F36', fg: '#FFFFFF', short: 'CMB', logo: BANK_ICON_DATA_URLS.CIMB },
  { code: '073', abbr: 'LH', name: 'ธนาคารแลนด์ แอนด์ เฮ้าส์ (LH Bank)', bg: '#6D6E71', fg: '#FFFFFF', short: 'LH', logo: BANK_ICON_DATA_URLS.LHB },
  { code: '067', abbr: 'TISCO', name: 'ธนาคารทิสโก้ (TISCO)', bg: '#12549F', fg: '#FFFFFF', short: 'TIS', logo: BANK_ICON_DATA_URLS.TISCO },
  { code: '066', abbr: 'IBANK', name: 'ธนาคารอิสลามแห่งประเทศไทย (IBANK)', bg: '#184615', fg: '#FFFFFF', short: 'IBK', logo: BANK_ICON_DATA_URLS.IBANK },
  { code: '071', abbr: 'TCRB', name: 'ธนาคารไทยเครดิต (Thai Credit)', bg: '#0066B3', fg: '#FFFFFF', short: 'TCR', logo: BANK_ICON_DATA_URLS.TCRB },
  { code: '070', abbr: 'ICBC', name: 'ธนาคารไอซีบีซี ไทย (ICBC Thai)', bg: '#C50F1F', fg: '#FFFFFF', short: 'ICB', logo: BANK_ICON_DATA_URLS.ICBC },
  { code: '098', abbr: 'SME', name: 'ธนาคารพัฒนาวิสาหกิจขนาดกลางและขนาดย่อม (SME D Bank)', bg: '#0072BC', fg: '#FFFFFF', short: 'SME' },
  { code: '035', abbr: 'EXIM', name: 'ธนาคารเพื่อการส่งออกและนำเข้า (EXIM Bank)', bg: '#005BAA', fg: '#FFFFFF', short: 'EXM' },
  { code: '017', abbr: 'CITI', name: 'ธนาคารซิตี้แบงก์ (Citibank)', bg: '#003B70', fg: '#FFFFFF', short: 'CIT', logo: BANK_ICON_DATA_URLS.CITI },
  { code: '020', abbr: 'SCBT', name: 'ธนาคารสแตนดาร์ดชาร์เตอร์ด (SCBT)', bg: '#0F6EAE', fg: '#FFFFFF', short: 'SC' },
  { code: '031', abbr: 'HSBC', name: 'ธนาคารฮ่องกงและเซี่ยงไฮ้ (HSBC)', bg: '#DB0011', fg: '#FFFFFF', short: 'HSB', logo: BANK_ICON_DATA_URLS.HSBC },
  { code: '052', abbr: 'BOC', name: 'ธนาคารแห่งประเทศจีน (BOC Thai)', bg: '#A71E32', fg: '#FFFFFF', short: 'BOC' },
  { code: '018', abbr: 'SMBC', name: 'ธนาคารซูมิโตโม มิตซุย (SMBC)', bg: '#004831', fg: '#FFFFFF', short: 'SMB' },
  { code: '039', abbr: 'MIZUHO', name: 'ธนาคารมิซูโฮ (Mizuho)', bg: '#150C6E', fg: '#FFFFFF', short: 'MZH' },
  { code: 'TMN', abbr: 'TMN', name: 'ทรูมันนี่ วอลเล็ท (TrueMoney Wallet)', bg: '#FF6B00', fg: '#FFFFFF', short: 'TMN', logo: BANK_ICON_DATA_URLS.TrueMoney },
  { code: 'PP', abbr: 'PP', name: 'พร้อมเพย์ (PromptPay)', bg: '#113566', fg: '#FFFFFF', short: 'PP', logo: BANK_ICON_DATA_URLS.PromptPay },
];

export const THAI_BANKS = THAI_BANK_LIST.reduce((acc, b) => {
  if (!acc[b.code]) acc[b.code] = b.name;
  return acc;
}, {});

export function findThaiBank(bankName) {
  if (!bankName) return null;
  const q = String(bankName).toLowerCase().trim();
  return (
    THAI_BANK_LIST.find((b) => b.name.toLowerCase() === q) ||
    THAI_BANK_LIST.find(
      (b) =>
        q === b.code.toLowerCase() ||
        q.includes(b.abbr.toLowerCase()) ||
        b.name.toLowerCase().includes(q) ||
        (b.code.length === 3 && q.includes(b.code.toLowerCase()))
    ) ||
    null
  );
}

export function BankLogo({ bankName, bankObj = null, size = 'sm' }) {
  const bank = bankObj || findThaiBank(bankName);
  const [failedLogo, setFailedLogo] = useState('');
  const dim =
    size === 'xs'
      ? 'w-4 h-4 rounded-[5px] text-[7px]'
      : size === 'md'
      ? 'w-7 h-7 rounded-lg text-[9px]'
      : 'w-5 h-5 rounded-md text-[8px]';

  if (!bank) {
    return (
      <span
        className={`${dim} inline-flex items-center justify-center shrink-0 bg-zinc-500/20 text-zinc-400 border border-current/15 font-bold`}
        aria-hidden="true"
      >
        <Building2 className={size === 'xs' ? 'w-2.5 h-2.5' : 'w-3 h-3'} />
      </span>
    );
  }

  if (bank.logo && failedLogo !== bank.logo) {
    return (
      <span
        className={`${dim} inline-flex items-center justify-center shrink-0 overflow-hidden select-none shadow-sm ring-1 ring-inset ring-black/10`}
        style={{ backgroundColor: bank.bg }}
        title={bank.name}
      >
        <img
          src={bank.logo}
          alt={bank.abbr}
          data-bank-icon={bank.abbr}
          draggable={false}
          onError={() => setFailedLogo(bank.logo)}
          className="w-full h-full object-cover"
        />
      </span>
    );
  }

  return (
    <span
      className={`${dim} inline-flex items-center justify-center shrink-0 font-extrabold tracking-tight leading-none select-none shadow-sm ring-1 ring-inset ring-black/15`}
      style={{ backgroundColor: bank.bg, color: bank.fg }}
      title={bank.name}
      aria-hidden="true"
    >
      {bank.short}
    </span>
  );
}

export default BankLogo;
