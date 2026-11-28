import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import type { ContractTerms, SignerAuditTrail } from "@/db/schema";
import { formatCurrency } from "@/lib/utils";

interface BuildContractPdfInput {
  dealId: string;
  campaignBrandName: string;
  voiceName: string;
  voiceChannelUrl: string;
  terms: ContractTerms;
  contractBody: string;
  signerAudit: SignerAuditTrail | null;
}

function wrapText(text: string, maxChars: number): string[] {
  const lines: string[] = [];
  for (const paragraph of text.split("\n")) {
    if (!paragraph.trim()) {
      lines.push("");
      continue;
    }
    const words = paragraph.split(/\s+/);
    let current = "";
    for (const word of words) {
      if ((current + " " + word).trim().length > maxChars) {
        if (current) lines.push(current.trim());
        current = word;
      } else {
        current = current ? `${current} ${word}` : word;
      }
    }
    if (current) lines.push(current.trim());
  }
  return lines;
}

function sanitizePdfText(input: unknown): string {
  const str =
    input instanceof Date ? input.toISOString() : String(input ?? "");
  // Standard PDF Helvetica/Times fonts only encode WinAnsi characters cleanly.
  return str
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/\u2022/g, "*")
    .replace(/[^\x20-\x7E\n]/g, "");
}

export async function generateContractPdf(input: BuildContractPdfInput): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  const serifBold = await pdfDoc.embedFont(StandardFonts.TimesRomanBold);
  const sans = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const sansBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const mono = await pdfDoc.embedFont(StandardFonts.Courier);

  const ink = rgb(0.08, 0.08, 0.075);
  const muted = rgb(0.36, 0.35, 0.32);
  const accent = rgb(0.08, 0.32, 0.18);
  const rule = rgb(0.84, 0.82, 0.78);

  let page = pdfDoc.addPage([612, 792]);
  let y = 740;
  const marginX = 52;

  const ensureSpace = (needed: number) => {
    if (y - needed < 56) {
      page = pdfDoc.addPage([612, 792]);
      y = 744;
    }
  };

  // Header
  page.drawText("KOLLABORATE", { x: marginX, y, size: 9, font: sansBold, color: accent });
  page.drawText(sanitizePdfText(`Deal Ref: ${input.dealId}`), {
    x: 410,
    y,
    size: 8.5,
    font: mono,
    color: muted,
  });
  y -= 24;

  page.drawText("B2B Creator Sponsorship Agreement", {
    x: marginX,
    y,
    size: 19,
    font: serifBold,
    color: ink,
  });
  y -= 16;

  page.drawText(
    sanitizePdfText(
      `Between ${input.terms.brandLegalName} ("Sponsor") and ${input.signerAudit?.legalName || input.voiceName} ("Creator")`
    ),
    { x: marginX, y, size: 10, font: sans, color: muted }
  );
  y -= 14;
  page.drawLine({ start: { x: marginX, y }, end: { x: 560, y }, thickness: 0.75, color: rule });
  y -= 20;

  // Key Commercial Terms Summary Box
  const summaryRows: Array<[string, string]> = [
    ["Deliverable Format", input.terms.deliverableFormat],
    ["Publish Target", input.terms.publishDeadline],
    ["Base Compensation", formatCurrency(input.terms.baseFeeCents)],
    [
      "Performance Bonus",
      input.terms.performanceBonusCents > 0
        ? `${formatCurrency(input.terms.performanceBonusCents)} (${input.terms.performanceMetric})`
        : "None (Fixed Fee)",
    ],
    ["Payment Terms", input.terms.paymentTerms],
    ["Factual Review Window", `${input.terms.factualReviewHours} hours (technical accuracy only)`],
    [
      "B2B Usage / Clipping Rights",
      input.terms.usageRightsGranted ? input.terms.usageRightsScope : "Not granted",
    ],
    ["Minimum Live Window", `${input.terms.minimumLiveMonths} months on ${input.voiceChannelUrl}`],
  ];

  page.drawText("COMMERCIAL TERMS SUMMARY", {
    x: marginX,
    y,
    size: 8.5,
    font: sansBold,
    color: accent,
  });
  y -= 14;

  for (const [label, value] of summaryRows) {
    ensureSpace(16);
    page.drawText(sanitizePdfText(`${label}:`), {
      x: marginX,
      y,
      size: 9,
      font: sansBold,
      color: ink,
    });
    page.drawText(sanitizePdfText(value).slice(0, 72), {
      x: marginX + 148,
      y,
      size: 9,
      font: sans,
      color: muted,
    });
    y -= 14;
  }

  y -= 8;
  page.drawLine({ start: { x: marginX, y }, end: { x: 560, y }, thickness: 0.75, color: rule });
  y -= 20;

  // Agreement body
  const wrapped = wrapText(sanitizePdfText(input.contractBody), 88);
  for (const line of wrapped) {
    ensureSpace(14);
    if (line === "") {
      y -= 6;
      continue;
    }
    const isHeading = /^\d+\.\s+[A-Z]/.test(line);
    page.drawText(line, {
      x: marginX,
      y,
      size: isHeading ? 10 : 9.2,
      font: isHeading ? sansBold : sans,
      color: isHeading ? ink : muted,
    });
    y -= isHeading ? 15 : 13;
  }

  // Page 2: Execution & ESIGN Audit Certificate
  const auditPage = pdfDoc.addPage([612, 792]);
  let ay = 740;

  auditPage.drawText("EXECUTION & ESIGN AUDIT CERTIFICATE", {
    x: marginX,
    y: ay,
    size: 9,
    font: sansBold,
    color: accent,
  });
  ay -= 22;
  auditPage.drawText(
    input.signerAudit ? "Executed Electronically via Kollaborate Deal Room" : "Draft — Awaiting Creator Signature",
    { x: marginX, y: ay, size: 16, font: serifBold, color: ink }
  );
  ay -= 18;
  auditPage.drawLine({
    start: { x: marginX, y: ay },
    end: { x: 560, y: ay },
    thickness: 0.75,
    color: rule,
  });
  ay -= 26;

  // Sponsor block
  auditPage.drawText("SPONSOR PARTY", { x: marginX, y: ay, size: 8.5, font: sansBold, color: muted });
  ay -= 16;
  auditPage.drawText(sanitizePdfText(input.terms.brandLegalName), {
    x: marginX,
    y: ay,
    size: 11,
    font: sansBold,
    color: ink,
  });
  ay -= 14;
  auditPage.drawText(sanitizePdfText(`Authorized Contact: ${input.terms.brandContactEmail}`), {
    x: marginX,
    y: ay,
    size: 9.5,
    font: sans,
    color: muted,
  });
  ay -= 30;

  // Creator block
  auditPage.drawText("CREATOR PARTY & IDENTITY ATTESTATION", {
    x: marginX,
    y: ay,
    size: 8.5,
    font: sansBold,
    color: muted,
  });
  ay -= 18;

  if (input.signerAudit) {
    const auditRows: Array<[string, string]> = [
      ["Legal Name", input.signerAudit.legalName],
      ["Business Entity / LLC", input.signerAudit.entityName || "Individual / Sole Proprietor"],
      ["Verified Email (OTP)", input.signerAudit.email],
      ["Billing Address", input.signerAudit.billingAddress],
      ["Electronic Signature", `${input.signerAudit.signatureText} (${input.signerAudit.signatureMode})`],
      ["OTP Verified (UTC)", input.signerAudit.otpVerifiedAt],
      ["Signed At (UTC)", input.signerAudit.signedAt],
      ["Signer IP Address", input.signerAudit.ipAddress],
      ["Signer User-Agent", input.signerAudit.userAgent.slice(0, 64)],
      ["Agreement SHA-256", input.signerAudit.documentSha256],
    ];

    for (const [k, v] of auditRows) {
      auditPage.drawText(sanitizePdfText(`${k}:`), {
        x: marginX,
        y: ay,
        size: 9,
        font: sansBold,
        color: ink,
      });
      auditPage.drawText(sanitizePdfText(v), {
        x: marginX + 145,
        y: ay,
        size: k === "Agreement SHA-256" ? 7.5 : 9,
        font: k === "Agreement SHA-256" ? mono : sans,
        color: muted,
      });
      ay -= 17;
    }

    ay -= 22;
    auditPage.drawText(
      "This agreement was executed electronically pursuant to the U.S. ESIGN Act (15 U.S.C. 7001) and UETA.",
      { x: marginX, y: ay, size: 8.5, font: sans, color: muted }
    );
  } else {
    auditPage.drawText("Not yet signed. Send the Magic Deal Room link to the Creator to execute.", {
      x: marginX,
      y: ay,
      size: 10,
      font: sans,
      color: muted,
    });
  }

  return pdfDoc.save();
}
