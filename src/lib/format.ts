import type { DealStage } from "@/db/schema";

export const DEAL_STAGES: Array<{ key: DealStage; label: string }> = [
  { key: "vetted", label: "Vetted" },
  { key: "pitched", label: "Pitched" },
  { key: "negotiating", label: "Negotiating" },
  { key: "contract_sent", label: "Contract Sent" },
  { key: "signed", label: "Signed" },
  { key: "draft_review", label: "Factual Review" },
  { key: "scheduled", label: "Scheduled" },
  { key: "live_verified", label: "Live & Verified" },
  { key: "paid", label: "Paid" },
];

export function formatCurrency(cents: number): string {
  const dollars = cents / 100;
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: dollars % 1 === 0 ? 0 : 2,
  }).format(dollars);
}

export function formatNumber(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}k`;
  return String(n);
}
