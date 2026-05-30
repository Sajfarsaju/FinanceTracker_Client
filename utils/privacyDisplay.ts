import { formatINR } from "@/utils/financeUtils";

/** Visual placeholder — not secrecy (values still exist in data / network). */
export const PRIVACY_AMOUNT_INR_PLACEHOLDER = "₹••••";
export const PRIVACY_LABEL_PLACEHOLDER = "••••••";

export function formatINRPrivacy(amount: number, privacyMode: boolean): string {
  if (privacyMode) return PRIVACY_AMOUNT_INR_PLACEHOLDER;
  return formatINR(amount);
}

export function privacyLabel(privateMode: boolean, label: string): string {
  if (!privateMode) return label;
  return PRIVACY_LABEL_PLACEHOLDER;
}

/** Whole numbers displayed as placeholders (percent chips, budgets). */
export function formatPercentPrivacy(num: number, privacyMode: boolean): string {
  if (privacyMode) return "••%";
  return `${num.toFixed(0)}%`;
}
