export type NavItem = {
  href: string;
  label: string;
  description: string;
};

export type CampaignSummary = {
  id: string;
  name: string;
  status: string;
  audience: string;
  output: string;
  approvals: string;
};

export const navItems: NavItem[] = [
  { href: "/", label: "Dashboard", description: "Overview and current work." },
  { href: "/leads", label: "Leads", description: "Import, qualify, and inspect contacts." },
  { href: "/campaigns", label: "Campaigns", description: "Create campaigns and edit workflows." },
  { href: "/knowledge-base", label: "Knowledge Base", description: "Manage source material and assets." },
  { href: "/review", label: "Review", description: "Validate drafts and retry work." },
  { href: "/settings", label: "Settings", description: "Provider and environment settings." },
];

export const statCards = [
  { label: "Active campaigns", value: "06", detail: "4 ready, 2 generating" },
  { label: "Leads in flight", value: "1,248", detail: "892 enriched, 356 pending" },
  { label: "Knowledge assets", value: "143", detail: "32 files, 88 snippets, 23 images" },
  { label: "Generation pass rate", value: "87%", detail: "after first validation run" },
];

export const campaignSummaries: CampaignSummary[] = [
  {
    id: "camp-summit-2026",
    name: "Cloud Security Summit 2026",
    status: "Ready for review",
    audience: "CISOs at upper-mid-market SaaS",
    output: "Email + landing page",
    approvals: "31 / 40 approved",
  },
  {
    id: "camp-finops-guide",
    name: "FinOps Guide Download Push",
    status: "Generating",
    audience: "VP Finance and FinOps leads",
    output: "Email + PDF",
    approvals: "12 / 60 approved",
  },
  {
    id: "camp-ai-ops-brief",
    name: "AI Ops Executive Brief",
    status: "Draft",
    audience: "IT operations directors",
    output: "Email",
    approvals: "0 / 24 approved",
  },
];

export const pipelineSteps = [
  {
    step: "Import leads",
    summary: "CSV upload with account grouping, dedupe, and status tagging.",
  },
  {
    step: "Ground the model",
    summary: "Attach documents, snippets, and optional website enrichment.",
  },
  {
    step: "Shape the campaign",
    summary: "Brief + activities + versioned prompt templates per output medium.",
  },
  {
    step: "Preview and bulk generate",
    summary: "Single-lead preview first, then queue generation jobs for the full segment.",
  },
  {
    step: "Validate and approve",
    summary: "Check CTA clarity, placeholders, tone, personalization, and export readiness.",
  },
];

export const leadColumns = [
  "Name",
  "Company",
  "Role",
  "Region",
  "Status",
  "Enrichment",
];

export const leadRows = [
  ["Ava Patel", "Northstar Cloud", "CISO", "North America", "MQL", "Ready"],
  ["Marcus Lin", "Pinebridge ERP", "VP Finance", "North America", "Lead", "Pending"],
  ["Talia Brooks", "DeltaFleet", "IT Director", "EMEA", "Opportunity", "Ready"],
  ["Noah Singh", "Harbor Systems", "Security Architect", "APAC", "Lead", "Queued"],
];

export const kbItems = [
  {
    name: "2026 platform overview.pdf",
    type: "File",
    tags: "platform, product, enterprise",
  },
  {
    name: "Healthcare compliance proof points",
    type: "Snippet",
    tags: "healthcare, trust, proof",
  },
  {
    name: "Hero illustration set",
    type: "Image",
    tags: "brand, landing-page",
  },
];

export const reviewQueue = [
  {
    lead: "Ava Patel",
    campaign: "Cloud Security Summit 2026",
    medium: "Email",
    score: "0.91",
    status: "Approve or export",
  },
  {
    lead: "Marcus Lin",
    campaign: "FinOps Guide Download Push",
    medium: "PDF",
    score: "0.74",
    status: "Needs CTA revision",
  },
  {
    lead: "Talia Brooks",
    campaign: "Cloud Security Summit 2026",
    medium: "Landing page",
    score: "0.82",
    status: "Check citations",
  },
];
