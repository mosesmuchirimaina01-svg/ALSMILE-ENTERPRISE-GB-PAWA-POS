// Client-side M-Pesa SMS parser for display/validation purposes

export interface ParsedMpesaSms {
  transaction_code: string;
  amount: number;
  phone_number: string;
  customer_name: string | null;
  transaction_date: string | null;
  account_reference: string | null;
}

export function isMpesaSms(message: string): boolean {
  return message.includes('Confirmed') && message.includes('Ksh') && message.includes('received from');
}

export function parseMpesaSms(message: string): ParsedMpesaSms | null {
  if (!isMpesaSms(message)) return null;

  const codeMatch = message.match(/^([A-Z0-9]+)\s+Confirmed/);
  const amountMatch = message.match(/Ksh([\d,]+\.?\d*)/);
  const namePhoneMatch = message.match(/received from\s+(.+?)\s+(0\d{9}|254\d{9}|\+254\d{9})/);
  const accountMatch = message.match(/Account:\s*([^\s.]+)/i);

  const code = codeMatch?.[1];
  const amount = amountMatch ? parseFloat(amountMatch[1].replace(/,/g, '')) : null;

  if (!code || !amount) return null;

  let phone = namePhoneMatch?.[2] || '';
  const cleaned = phone.replace(/\D/g, '');
  if (cleaned.startsWith('254')) phone = '0' + cleaned.slice(3);

  return {
    transaction_code: code,
    amount,
    phone_number: phone,
    customer_name: namePhoneMatch?.[1]?.trim() || null,
    transaction_date: null,
    account_reference: accountMatch?.[1] || null,
  };
}

export function normalizePhone(phone: string): string {
  const cleaned = phone.replace(/\D/g, '');
  if (cleaned.startsWith('254')) return '0' + cleaned.slice(3);
  if (cleaned.startsWith('+254')) return '0' + cleaned.slice(4);
  return cleaned.startsWith('0') ? cleaned : '0' + cleaned;
}
