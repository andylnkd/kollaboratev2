import type { ContractTerms } from "@/db/schema";
import { formatCurrency } from "@/lib/utils";

export function buildB2BContractBody(params: {
  brandName: string;
  voiceName: string;
  channelUrl: string;
  terms: ContractTerms;
  doSay: string[];
  neverSay: string[];
  trackingUrl: string;
  mentionCode: string;
}): string {
  const { terms } = params;
  const bonusClause =
    terms.performanceBonusCents > 0
      ? `In addition to the Base Fee, Sponsor will pay Creator a performance bonus of ${formatCurrency(
          terms.performanceBonusCents
        )} per ${terms.performanceMetric} attributed via Creator's unique tracking link (${
          params.trackingUrl
        }) or mention code (${params.mentionCode}) within 60 days of publication.`
      : `This engagement is structured as a fixed-fee sponsorship with no contingent commission.`;

  const usageClause = terms.usageRightsGranted
    ? `Creator grants Sponsor a non-exclusive, royalty-free right to clip, embed, and distribute excerpts of the sponsored segment (${terms.usageRightsScope}) with clear attribution to Creator.`
    : `Creator retains all rights to the content. Sponsor may link to the published video/issue but may not clip or re-upload excerpts for paid media without separate written approval.`;

  const guardrails =
    params.neverSay.length > 0
      ? `Technical & Compliance Guardrails: Creator agrees not to make the following prohibited claims: ${params.neverSay.join(
          "; "
        )}.`
      : `Creator agrees to represent technical product capabilities accurately based on Sponsor's provided documentation.`;

  return [
    `1. SCOPE & DELIVERABLE`,
    `Creator (${params.voiceName}, operating ${params.channelUrl}) agrees to produce and publish the following sponsored technical placement for Sponsor (${terms.brandLegalName}): ${terms.deliverableFormat}.`,
    `Deliverable Details: ${terms.deliverableDetails}`,
    `Target Publication Date: ${terms.publishDeadline}. Creator will include Sponsor's tracked URL (${params.trackingUrl}) in the primary description/show notes and, where supported by the platform, a pinned comment referencing code ${params.mentionCode}.`,
    ``,
    `2. EDITORIAL AUTHENTICITY & FACTUAL ACCURACY REVIEW`,
    `Sponsor values Creator's independent engineering voice. Creator will share an outline, rough cut, or draft link via the Kollaborate Deal Room prior to publishing. Sponsor has ${terms.factualReviewHours} hours to review solely for technical accuracy, compliance claims, and link placement. Sponsor will not demand unnatural script rewrites that undermine Creator's credibility. ${guardrails}`,
    ``,
    `3. COMPENSATION & PAYMENT TERMS`,
    `Base Fee: ${formatCurrency(terms.baseFeeCents)}. ${bonusClause}`,
    `Payment Schedule: ${terms.paymentTerms}. Creator is responsible for applicable taxes as an independent contractor.`,
    ``,
    `4. MINIMUM LIVE DURATION & VERIFICATION`,
    `Creator agrees to keep the published deliverable publicly accessible (with Sponsor's tracking link intact) for a minimum of ${terms.minimumLiveMonths} months from publication date. Automated verification via public platform APIs confirms publication and description link presence.`,
    ``,
    `5. B2B USAGE & CLIPPING RIGHTS`,
    usageClause,
    ``,
    `6. DISCLOSURE & INDEPENDENT CONTRACTOR`,
    `${
      terms.ftcDisclosureRequired
        ? "Creator will include clear sponsorship disclosure in accordance with FTC endorsement guidelines (16 CFR Part 255)."
        : "Parties will comply with applicable disclosure laws."
    } Nothing in this Agreement creates an employment, partnership, or agency relationship. Electronic execution via Kollaborate's OTP-verified Deal Room constitutes a legally binding signature under the U.S. ESIGN Act and UETA.`,
  ].join("\n");
}
