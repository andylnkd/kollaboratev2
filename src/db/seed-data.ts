import type {
  CampaignRecord,
  VoiceRecord,
  DealRecord,
  DealEventRecord,
  LinkClickRecord,
  ConversionEventRecord,
  VideoSnapshotRecord,
  LeadRecord,
  ContractTerms,
} from "@/db/schema";
import { buildB2BContractBody } from "@/services/contracts";
import { sha256 } from "@/lib/utils";

export interface LocalStoreData {
  campaigns: CampaignRecord[];
  voices: VoiceRecord[];
  deals: DealRecord[];
  dealEvents: DealEventRecord[];
  linkClicks: LinkClickRecord[];
  conversionEvents: ConversionEventRecord[];
  videoSnapshots: VideoSnapshotRecord[];
  leads: LeadRecord[];
}

export function createSeedStoreData(): LocalStoreData {
  const now = new Date();
  const daysAgo = (d: number) => new Date(now.getTime() - d * 86_400_000);
  const daysFromNow = (d: number) => new Date(now.getTime() + d * 86_400_000);

  const campaign1: CampaignRecord = {
    id: "cmp_chem_apex01",
    clientToken: "apexflow-chem-q2",
    companyId: null,
    brandName: "ApexFlow Industrial AI",
    brandUrl: "https://apexflow.industrial",
    industry: "Chemical Plant & Process Automation",
    productSummary:
      "Read-only shadow-mode AI layer over existing PLC/SCADA historians that detects valve drift, alarm flooding, and batch yield anomalies 4–12 hours before unplanned shutdowns.",
    targetBuyer:
      "Controls Engineers, Process Safety / Reliability Directors, and Plant Managers at mid-size specialty chemical & batch manufacturing plants.",
    pitchStyle:
      "3-minute technical problem walkthrough (alarm flooding & OPC-UA sensor drift) with live historian replay — zero hype, engineering demo & plant downtime ROI checklist CTA.",
    ctaGoal: "Book 15-minute engineering demo or download Plant Downtime ROI Sheet",
    doSay: [
      "Connects read-only over OPC-UA / Rockwell ControlLogix & Siemens S7 without touching safety PLC loops",
      "14-day shadow pilot using existing plant historian tags",
      "Built for working controls teams tired of 400+ nuisance alarms per shift",
    ],
    neverSay: [
      "Never claim autonomous replacement of SIL-rated safety instrumented systems (SIS)",
      "Never claim automatic OSHA or EPA regulatory certification",
      "Never promise guaranteed zero-downtime percentages without a plant audit",
    ],
    budgetCents: 600000,
    status: "active",
    createdAt: daysAgo(12),
    updatedAt: daysAgo(1),
  };

  const voice1: VoiceRecord = {
    id: "voc_alex_plc01",
    name: "Alex Kowalski",
    handle: "@PLCProcessControlsLab",
    platform: "youtube",
    channelUrl: "https://youtube.com/@PLCProcessControlsLab",
    channelId: "UC_demo_plc_lab_01",
    contactEmail: "alex@plccontrolslab.io",
    linkedinUrl: "https://linkedin.com/in/alex-kowalski-controls",
    niche: "PLC Programming, SCADA & Chemical Process Instrumentation",
    subscriberCount: 11400,
    avgViews: 4850,
    buyerDensityScore: 96,
    authenticityScore: 98,
    verificationStatus: "ownership_verified",
    ownershipProof: "Matched verified channel business domain plccontrolslab.io",
    legalName: "Alex Kowalski",
    entityName: "Kowalski Controls Media LLC",
    representMeEnabled: false,
    floorRateCents: 110000,
    completedDealsCount: 2,
    onTimeRatePct: 100,
    auditMetrics: {
      subscribers: 11400,
      avgViews: 4850,
      videoCount: 84,
      engagementRatePct: 5.8,
      viewsToSubRatio: 0.43,
      transcriptsAnalyzed: 4,
      commentsAnalyzed: 142,
      humanAuthenticityScore: 98,
      buyerDensityScore: 96,
      buyerSummary:
        "Working senior controls engineer (14 yrs Gulf Coast petrochemical). Comment section is overwhelmingly practicing plant instrumentation techs and reliability engineers debating real ControlLogix, PID tuning, and alarm rationalization issues.",
      redFlags: [],
      greenFlags: [
        "0.43 views-to-subscriber ratio (well above 0.15 B2B benchmark)",
        "Host shows real workbench PLC racks and authentic SCADA screen captures",
        "High practitioner comment density (plant shift leads & controls engineers)",
      ],
      sampleComments: [
        {
          author: "Dan_ControlsEng",
          text: "We just hit 600 nuisance alarms on our reactor cooling loop last night shift. What are you using to correlate valve position drift before the trip?",
          videoTitle: "Fixing Alarm Flooding in Legacy SCADA Plants",
          signal: "Direct pain point match — reactor alarm flooding & valve drift",
        },
        {
          author: "R.Mendoza_ChemOps",
          text: "Shared this with our reliability manager in Baton Rouge. Trying to justify an OPC-UA historian upgrade before Q3 turnaround.",
          videoTitle: "OPC-UA vs Classic Historian Polling in Batch Chemical Units",
          signal: "Decision-maker buying signal — Q3 turnaround budget",
        },
        {
          author: "Steve_IandE",
          text: "Finally someone who actually works in a plant and doesn't just read a Siemens datasheet.",
          videoTitle: "PID Loop Oscillation Debugging Step-by-Step",
          signal: "High audience trust & domain credibility",
        },
      ],
      recentTopics: [
        "Fixing Alarm Flooding in Legacy SCADA Plants",
        "OPC-UA vs Classic Historian Polling in Batch Chemical Units",
        "PID Loop Oscillation Debugging Step-by-Step",
      ],
    },
    createdAt: daysAgo(11),
    updatedAt: daysAgo(1),
  };

  const voice2: VoiceRecord = {
    id: "voc_priya_batch02",
    name: "Dr. Priya Nair",
    handle: "@BatchPlantReliability",
    platform: "youtube",
    channelUrl: "https://youtube.com/@BatchPlantReliability",
    channelId: "UC_demo_batch_rel_02",
    contactEmail: "priya@batchreliability.com",
    linkedinUrl: "https://linkedin.com/in/priya-nair-cheme",
    niche: "Chemical Process Reliability & Predictive Maintenance",
    subscriberCount: 8900,
    avgViews: 6100,
    buyerDensityScore: 94,
    authenticityScore: 97,
    verificationStatus: "accredited",
    ownershipProof: "Verified channel business email + ESIGN OTP legal entity attestation",
    legalName: "Priya Nair, PhD",
    entityName: "Nair Process Advisory LLC",
    representMeEnabled: true,
    floorRateCents: 125000,
    completedDealsCount: 4,
    onTimeRatePct: 100,
    auditMetrics: {
      subscribers: 8900,
      avgViews: 6100,
      videoCount: 52,
      engagementRatePct: 6.4,
      viewsToSubRatio: 0.69,
      transcriptsAnalyzed: 3,
      commentsAnalyzed: 118,
      humanAuthenticityScore: 97,
      buyerDensityScore: 94,
      buyerSummary:
        "Chemical engineering PhD & reliability consultant. Audience consists of plant managers, maintenance planners, and process engineers in specialty chemicals and pharma manufacturing.",
      redFlags: [],
      greenFlags: [
        "0.69 views-to-sub ratio shows strong search & peer-sharing traffic",
        "Accredited on Kollaborate (4/4 deals delivered on time)",
        "Opted into Represent Me for vetted industrial B2B sponsors",
      ],
      sampleComments: [
        {
          author: "T.Halvorsen_PlantMgr",
          text: "Our biggest bleed is unplanned agitator seal & control valve stops. Would love a breakdown of read-only monitoring tools that don't require IT approval nightmares.",
          videoTitle: "Why Predictive Maintenance Fails in Specialty Chemical Plants",
          signal: "Explicit software buying request from a Plant Manager",
        },
      ],
      recentTopics: [
        "Why Predictive Maintenance Fails in Specialty Chemical Plants",
        "Calculating True Cost of 1 Hour of Batch Reactor Downtime",
      ],
    },
    createdAt: daysAgo(15),
    updatedAt: daysAgo(1),
  };

  const voice3: VoiceRecord = {
    id: "voc_marcus_field03",
    name: "Marcus Vance",
    handle: "@IndustrialFieldAuto",
    platform: "youtube",
    channelUrl: "https://youtube.com/@IndustrialFieldAuto",
    channelId: "UC_demo_field_auto_03",
    contactEmail: "marcus@industrialfieldauto.com",
    linkedinUrl: "https://linkedin.com/in/marcus-vance-automation",
    niche: "Industrial, Ag & Construction Field Automation Teardowns",
    subscriberCount: 14200,
    avgViews: 5300,
    buyerDensityScore: 89,
    authenticityScore: 94,
    verificationStatus: "audited",
    ownershipProof: "Pending email reply confirmation",
    legalName: null,
    entityName: null,
    representMeEnabled: false,
    floorRateCents: null,
    completedDealsCount: 0,
    onTimeRatePct: 100,
    auditMetrics: {
      subscribers: 14200,
      avgViews: 5300,
      videoCount: 67,
      engagementRatePct: 4.9,
      viewsToSubRatio: 0.37,
      transcriptsAnalyzed: 3,
      commentsAnalyzed: 96,
      humanAuthenticityScore: 94,
      buyerDensityScore: 89,
      buyerSummary:
        "Hands-on systems integrator covering industrial telemetry, rugged edge gateways, and heavy plant/ag automation retrofits.",
      redFlags: ["Has not done formal B2B sponsorships before — keep contract 1-page plain English"],
      greenFlags: [
        "Strong systems-integrator audience (high referral multiplier across plants)",
        "Authentic field site footage",
      ],
      sampleComments: [
        {
          author: "K_SystemsIntegrator",
          text: "Do you have a preferred anomaly detection layer that sits cleanly above Ignition SCADA?",
          videoTitle: "Retrofitting 20-Year-Old Process Lines with Edge Gateways",
          signal: "Active evaluation of SCADA analytics layer",
        },
      ],
      recentTopics: [
        "Retrofitting 20-Year-Old Process Lines with Edge Gateways",
        "Cellular vs Private LTE Telemetry on Remote Ag & Chemical Sites",
      ],
    },
    createdAt: daysAgo(9),
    updatedAt: daysAgo(5),
  };

  const terms1: ContractTerms = {
    deliverableFormat: "3-Minute Technical Integration in Dedicated Controls Video",
    deliverableDetails:
      "Walk through a real chemical-plant alarm flooding & valve-drift scenario using ApexFlow's read-only OPC-UA shadow sandbox. Include tracked link in top 2 lines of description + pinned comment.",
    publishDeadline: daysFromNow(14).toISOString().slice(0, 10),
    minimumLiveMonths: 12,
    factualReviewHours: 48,
    usageRightsGranted: true,
    usageRightsScope: "90-second clip embeddable on Sponsor website, sales decks, and organic LinkedIn",
    ftcDisclosureRequired: true,
    baseFeeCents: 120000,
    performanceBonusCents: 15000,
    performanceMetric: "qualified plant engineering demo booked",
    paymentTerms: "50% upon factual draft approval, 50% Net-7 after verified publication",
    brandLegalName: "ApexFlow Industrial AI, Inc.",
    brandContactEmail: "founders@apexflow.industrial",
  };

  const contractBody1 = buildB2BContractBody({
    brandName: campaign1.brandName,
    voiceName: voice1.name,
    channelUrl: voice1.channelUrl,
    terms: terms1,
    doSay: campaign1.doSay,
    neverSay: campaign1.neverSay,
    trackingUrl: "http://localhost:3000/go/apex-alex",
    mentionCode: "ALEXPLC",
  });

  const deal1: DealRecord = {
    id: "deal_apex_alex01",
    campaignId: campaign1.id,
    voiceId: voice1.id,
    magicToken: "apexflow-alex-controls",
    stage: "contract_sent",
    clientApproval: "approved",
    fitSummary:
      "96/100 Buyer Density — Gulf Coast controls engineer whose last video comments literally asked how to detect valve drift before shift trips.",
    outreachSubject: "Your alarm flooding breakdown + technical sandbox for chemical plants",
    outreachEmailDraft:
      "Hey Alex — watched your breakdown on SCADA alarm flooding (especially the point on nuisance trips burying real valve drift). We built a read-only OPC-UA shadow layer for chemical plant controls teams and would love to sponsor a 3-minute engineering walkthrough — full technical honesty, no corporate script. Thinking $1,200 base + $150/booked plant demo. Open to seeing our 1-page brief?",
    nativeTalkingPoints: [
      "Open with the exact real-world pain your viewers mentioned in comments: 400+ nuisance SCADA alarms hiding a slow control-valve drift on a batch reactor.",
      "Show the read-only OPC-UA historian feed inside the sandbox — emphasize it NEVER writes back to safety PLC loops (zero SIL risk).",
      "Walk through how the 14-day shadow pilot surfaces an early failure warning 6 hours before an unplanned stop.",
      "Point controls engineers to the Plant Downtime ROI Sheet or 15-min engineering call via your description link (code ALEXPLC).",
    ],
    contractTerms: terms1,
    contractBody: contractBody1,
    otpCodeHash: null,
    otpExpiresAt: null,
    otpVerifiedAt: null,
    signerAudit: null,
    counterOfferNote: null,
    draftSubmissionUrl: null,
    draftNotes: null,
    factualReviewStatus: "not_submitted",
    factualReviewNotes: null,
    liveVideoUrl: null,
    liveVideoId: null,
    linkVerifiedInDescription: false,
    trackingCode: "apex-alex",
    destinationUrl: "https://apexflow.industrial/chemical-plant-demo",
    mentionCode: "ALEXPLC",
    lastTouchAt: daysAgo(3),
    nextFollowUpAt: daysAgo(1), // Due now so it surfaces in the Follow-Up Radar!
    followUpNote: "Contract sent 3 days ago — send polite 2-line nudge asking if any clause needs tweaking.",
    createdAt: daysAgo(7),
    updatedAt: daysAgo(3),
  };

  const terms2: ContractTerms = {
    deliverableFormat: "Dedicated 4-Minute Reliability Case Study Segment + Pinned Link",
    deliverableDetails:
      "Analyze the hidden cost of 1 hour of batch reactor downtime and demonstrate read-only historian anomaly detection. Include tracked link + mention code PRIYA.",
    publishDeadline: daysAgo(5).toISOString().slice(0, 10),
    minimumLiveMonths: 12,
    factualReviewHours: 48,
    usageRightsGranted: true,
    usageRightsScope: "60-second excerpt for Sponsor website & investor/sales materials",
    ftcDisclosureRequired: true,
    baseFeeCents: 140000,
    performanceBonusCents: 15000,
    performanceMetric: "qualified plant engineering demo booked",
    paymentTerms: "Net-7 upon verified publication",
    brandLegalName: "ApexFlow Industrial AI, Inc.",
    brandContactEmail: "founders@apexflow.industrial",
  };

  const contractBody2 = buildB2BContractBody({
    brandName: campaign1.brandName,
    voiceName: voice2.name,
    channelUrl: voice2.channelUrl,
    terms: terms2,
    doSay: campaign1.doSay,
    neverSay: campaign1.neverSay,
    trackingUrl: "http://localhost:3000/go/apex-priya",
    mentionCode: "PRIYA",
  });

  const deal2: DealRecord = {
    id: "deal_apex_priya02",
    campaignId: campaign1.id,
    voiceId: voice2.id,
    magicToken: "apexflow-priya-batch",
    stage: "live_verified",
    clientApproval: "approved",
    fitSummary:
      "94/100 Buyer Density — PhD reliability consultant trusted directly by specialty chemical Plant Managers.",
    outreachSubject: "Sponsoring your batch downtime teardown — read-only historian AI",
    outreachEmailDraft:
      "Hi Dr. Nair — loved your breakdown on why predictive maintenance stalls in specialty chemical plants. Would love to fund a 4-minute engineering segment showing a 14-day read-only shadow pilot ($1,400 base + $150/qualified demo).",
    nativeTalkingPoints: [
      "Frame around why plant IT & safety teams reject black-box predictive maintenance tools.",
      "Demonstrate read-only OPC-UA ingestion and early valve/seal drift scoring.",
      "Share the Plant Downtime ROI calculator via the description link (mention code PRIYA).",
    ],
    contractTerms: terms2,
    contractBody: contractBody2,
    otpCodeHash: null,
    otpExpiresAt: null,
    otpVerifiedAt: daysAgo(9),
    signerAudit: {
      legalName: "Priya Nair, PhD",
      entityName: "Nair Process Advisory LLC",
      email: "priya@batchreliability.com",
      billingAddress: "410 Congress Ave, Suite 1400, Austin, TX 78701",
      signatureText: "Priya Nair, PhD",
      signatureMode: "typed",
      otpVerifiedAt: daysAgo(9).toISOString(),
      signedAt: daysAgo(9).toISOString(),
      ipAddress: "198.51.100.42",
      userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 14_6)",
      documentSha256: sha256(contractBody2),
    },
    counterOfferNote: null,
    draftSubmissionUrl: "https://youtu.be/unlisted_draft_demo",
    draftNotes: "Attached unlisted cut — technical segment runs 04:10 to 08:25.",
    factualReviewStatus: "approved",
    factualReviewNotes: "Technically spotless. Confirmed read-only OPC-UA phrasing is accurate.",
    liveVideoUrl: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
    liveVideoId: "dQw4w9WgXcQ",
    linkVerifiedInDescription: true,
    trackingCode: "apex-priya",
    destinationUrl: "https://apexflow.industrial/chemical-plant-demo",
    mentionCode: "PRIYA",
    lastTouchAt: daysAgo(2),
    nextFollowUpAt: daysFromNow(5),
    followUpNote: "Day-7 video metrics & payout check.",
    createdAt: daysAgo(12),
    updatedAt: daysAgo(2),
  };

  const terms3: ContractTerms = {
    deliverableFormat: "2.5-Minute Field Integration Walkthrough",
    deliverableDetails:
      "Show how systems integrators layer anomaly detection above Ignition/OPC-UA without replacing plant PLCs.",
    publishDeadline: daysFromNow(21).toISOString().slice(0, 10),
    minimumLiveMonths: 12,
    factualReviewHours: 48,
    usageRightsGranted: true,
    usageRightsScope: "60-second clip for Sponsor LinkedIn and technical landing page",
    ftcDisclosureRequired: true,
    baseFeeCents: 100000,
    performanceBonusCents: 12500,
    performanceMetric: "qualified engineering demo booked",
    paymentTerms: "Net-7 upon verified publication",
    brandLegalName: "ApexFlow Industrial AI, Inc.",
    brandContactEmail: "founders@apexflow.industrial",
  };

  const contractBody3 = buildB2BContractBody({
    brandName: campaign1.brandName,
    voiceName: voice3.name,
    channelUrl: voice3.channelUrl,
    terms: terms3,
    doSay: campaign1.doSay,
    neverSay: campaign1.neverSay,
    trackingUrl: "http://localhost:3000/go/apex-marcus",
    mentionCode: "MARCUS",
  });

  const deal3: DealRecord = {
    id: "deal_apex_marcus03",
    campaignId: campaign1.id,
    voiceId: voice3.id,
    magicToken: "apexflow-marcus-field",
    stage: "pitched",
    clientApproval: "pending",
    fitSummary:
      "89/100 Buyer Density — Systems integrator audience with high multi-plant referral leverage.",
    outreachSubject: "Your Ignition SCADA retrofit video + sponsoring an integrator teardown",
    outreachEmailDraft:
      "Hey Marcus — saw the comment thread on your edge gateway retrofit video asking about anomaly detection layers over Ignition. We built ApexFlow specifically for chemical & industrial lines and would love to sponsor a 2.5-min honest walkthrough ($1,000 base + $125/booked demo). Interested?",
    nativeTalkingPoints: [
      "Reference the common integrator headache: clients asking for 'AI monitoring' without letting anyone touch PLC logic.",
      "Show 10-minute read-only Ignition/OPC-UA connector setup.",
      "Direct integrators and plant engineers to the sandbox link (code MARCUS).",
    ],
    contractTerms: terms3,
    contractBody: contractBody3,
    otpCodeHash: null,
    otpExpiresAt: null,
    otpVerifiedAt: null,
    signerAudit: null,
    counterOfferNote: null,
    draftSubmissionUrl: null,
    draftNotes: null,
    factualReviewStatus: "not_submitted",
    factualReviewNotes: null,
    liveVideoUrl: null,
    liveVideoId: null,
    linkVerifiedInDescription: false,
    trackingCode: "apex-marcus",
    destinationUrl: "https://apexflow.industrial/chemical-plant-demo",
    mentionCode: "MARCUS",
    lastTouchAt: daysAgo(5),
    nextFollowUpAt: daysAgo(2), // Overdue follow-up!
    followUpNote: "Initial pitch sent 5 days ago with no reply — send concise 3-line follow-up.",
    createdAt: daysAgo(6),
    updatedAt: daysAgo(5),
  };

  // Realistic clicks, conversions, and verified video snapshots for Deal 2
  const clicks: LinkClickRecord[] = Array.from({ length: 18 }, (_, i) => ({
    id: i + 1,
    dealId: deal2.id,
    trackingCode: deal2.trackingCode,
    referrer: "https://www.youtube.com/",
    userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64)",
    ipHash: sha256(`visitor_${i}`),
    isBot: false,
    createdAt: daysAgo(Math.max(0, 4 - Math.floor(i / 5))),
  }));

  const conversions: ConversionEventRecord[] = [
    {
      id: 1,
      dealId: deal2.id,
      eventType: "demo_booked",
      source: "cal.com",
      valueCents: 0,
      notes: "Reliability Director — Gulf Coast specialty chemical plant (3 batch units)",
      createdAt: daysAgo(3),
    },
    {
      id: 2,
      dealId: deal2.id,
      eventType: "demo_booked",
      source: "mention_code",
      valueCents: 0,
      notes: "Plant Controls Lead mentioned code PRIYA on inbound engineering call",
      createdAt: daysAgo(2),
    },
    {
      id: 3,
      dealId: deal2.id,
      eventType: "lead",
      source: "cal.com",
      valueCents: 0,
      notes: "Downloaded Plant Downtime ROI Sheet — Midwest polymer plant",
      createdAt: daysAgo(1),
    },
  ];

  const snapshots: VideoSnapshotRecord[] = [
    {
      id: 1,
      dealId: deal2.id,
      videoId: "dQw4w9WgXcQ",
      viewCount: 6420,
      likeCount: 412,
      commentCount: 54,
      linkPresent: true,
      buyerQuestions: [
        {
          author: "Greg_ChemPlantRel",
          text: "Does ApexFlow pull tags directly from Aspen IP.21 or only OPC-UA? We're evaluating a shadow pilot for Q2.",
          videoTitle: "How 1 Hour of Batch Reactor Downtime Costs $48k (And How to Catch Valve Drift Early)",
          signal: "High buying intent — specific historian integration & Q2 pilot",
        },
        {
          author: "SarahK_Controls",
          text: "Just shared the ROI sheet link with our site manager in Houston. Love that it stays strictly read-only.",
          videoTitle: "How 1 Hour of Batch Reactor Downtime Costs $48k (And How to Catch Valve Drift Early)",
          signal: "Internal champion sharing link with site decision-maker",
        },
      ],
      capturedAt: daysAgo(1),
    },
  ];

  const events: DealEventRecord[] = [
    {
      id: 1,
      dealId: deal1.id,
      actor: "operator",
      eventType: "contract_sent",
      summary: "Generated 1-page B2B Sponsorship Agreement and sent Magic Deal Room link to Alex Kowalski.",
      metadata: null,
      createdAt: daysAgo(3),
    },
    {
      id: 2,
      dealId: deal2.id,
      actor: "voice",
      eventType: "contract_signed",
      summary: "Priya Nair, PhD verified email OTP and electronically signed B2B Sponsorship Agreement.",
      metadata: null,
      createdAt: daysAgo(9),
    },
    {
      id: 3,
      dealId: deal2.id,
      actor: "operator",
      eventType: "factual_review_approved",
      summary: "Approved technical accuracy of unlisted cut (04:10–08:25).",
      metadata: null,
      createdAt: daysAgo(6),
    },
    {
      id: 4,
      dealId: deal2.id,
      actor: "system",
      eventType: "video_verified",
      summary: "Verified live YouTube video (6,420 views), description link intact, and flagged 2 buyer questions in comments.",
      metadata: null,
      createdAt: daysAgo(1),
    },
  ];

  return {
    campaigns: [campaign1],
    voices: [voice1, voice2, voice3],
    deals: [deal1, deal2, deal3],
    dealEvents: events,
    linkClicks: clicks,
    conversionEvents: conversions,
    videoSnapshots: snapshots,
    leads: [],
  };
}
