export const demoIds = {
  organizationId: "11111111-1111-1111-1111-111111111111",
  userId: "22222222-2222-2222-2222-222222222222",
  accountId: "33333333-3333-3333-3333-333333333333",
  campaignId: "44444444-4444-4444-4444-444444444444",
  leadId: "55555555-5555-5555-5555-555555555555",
  assetId: "66666666-6666-6666-6666-666666666666"
};

export const demoSeed = {
  organizations: [
    {
      id: demoIds.organizationId,
      name: "Northstar Labs",
      slug: "northstar-labs"
    }
  ],
  users: [
    {
      id: demoIds.userId,
      organizationId: demoIds.organizationId,
      email: "founder@example.com",
      displayName: "Founder"
    }
  ],
  accounts: [
    {
      id: demoIds.accountId,
      organizationId: demoIds.organizationId,
      name: "Northstar Labs",
      domain: "northstar.example"
    }
  ],
  campaigns: [
    {
      id: demoIds.campaignId,
      organizationId: demoIds.organizationId,
      ownerUserId: demoIds.userId,
      accountId: demoIds.accountId,
      name: "Q2 Product Launch",
      status: "draft"
    }
  ],
  leads: [
    {
      id: demoIds.leadId,
      organizationId: demoIds.organizationId,
      accountId: demoIds.accountId,
      email: "prospect@example.com",
      firstName: "Taylor",
      lastName: "Jordan",
      title: "VP Growth"
    }
  ],
  assets: [
    {
      id: demoIds.assetId,
      organizationId: demoIds.organizationId,
      campaignId: demoIds.campaignId,
      assetType: "document",
      title: "Campaign Brief"
    }
  ]
};
