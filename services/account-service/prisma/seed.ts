import { PrismaClient } from "@prisma/client";

// Seeds a demo account for the Keycloak user "amara" (see
// infra/keycloak/realm-export.json). Set AMARA_SUB to her real Keycloak
// `sub` claim (read it off a decoded access token after her first login) —
// falling back to a fixed placeholder for pure offline demo purposes.
const AMARA_SUB = process.env.AMARA_SUB ?? "demo-amara-sub";

const prisma = new PrismaClient();

async function main() {
  const account = await prisma.account.upsert({
    where: { accountNumber: "TL-0001-4471" },
    update: {},
    create: {
      ownerSub: AMARA_SUB,
      ownerUsername: "amara",
      accountNumber: "TL-0001-4471",
      accountType: "CHECKING",
      currency: "USD",
      balanceCents: 423000n,
      status: "ACTIVE",
    },
  });

  await prisma.transaction.createMany({
    data: [
      {
        accountId: account.id,
        ownerSub: AMARA_SUB,
        direction: "DEBIT",
        amountCents: 4200n,
        runningBalanceCents: 423000n,
        description: "Grocery Store",
        counterparty: "Grocery Store",
      },
      {
        accountId: account.id,
        ownerSub: AMARA_SUB,
        direction: "CREDIT",
        amountCents: 120000n,
        runningBalanceCents: 427200n,
        description: "Salary",
        counterparty: "Employer Inc.",
      },
      {
        accountId: account.id,
        ownerSub: AMARA_SUB,
        direction: "DEBIT",
        amountCents: 15000n,
        runningBalanceCents: 307200n,
        description: "Loan Repayment",
        counterparty: "TrustLedger Loans",
      },
    ],
    skipDuplicates: true,
  });

  await prisma.card.upsert({
    where: { id: "seed-card-4471" },
    update: {},
    create: {
      id: "seed-card-4471",
      accountId: account.id,
      ownerSub: AMARA_SUB,
      cardNumberMasked: "**** **** **** 4471",
      cardType: "DEBIT",
      status: "ACTIVE",
      monthlySpendLimitCents: 800000n,
    },
  });

  console.log(`Seeded account ${account.accountNumber} for owner_sub=${AMARA_SUB}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
