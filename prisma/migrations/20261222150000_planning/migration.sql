-- CreateTable
CREATE TABLE "ProjectPlan" (
    "projectId" TEXT NOT NULL,
    "months" INTEGER NOT NULL,
    "progress" DECIMAL(5,2),
    "remaining" DECIMAL(15,2),
    "contingency" DECIMAL(5,2) NOT NULL,
    "openingCash" DECIMAL(15,2) NOT NULL,
    "monthlyInflow" DECIMAL(15,2) NOT NULL,
    "includeLoanFunds" BOOLEAN NOT NULL DEFAULT false,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ProjectPlan_pkey" PRIMARY KEY ("projectId")
);

-- CreateTable
CREATE TABLE "CategoryBudget" (
    "projectId" TEXT NOT NULL,
    "categoryId" TEXT NOT NULL,
    "budget" DECIMAL(15,2) NOT NULL,

    CONSTRAINT "CategoryBudget_pkey" PRIMARY KEY ("projectId","categoryId")
);

-- CreateTable
CREATE TABLE "ContributionShare" (
    "projectId" TEXT NOT NULL,
    "personId" TEXT NOT NULL,
    "weight" INTEGER NOT NULL,

    CONSTRAINT "ContributionShare_pkey" PRIMARY KEY ("projectId","personId")
);

-- CreateTable
CREATE TABLE "Settlement" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "payerId" TEXT NOT NULL,
    "recipientId" TEXT NOT NULL,
    "amount" DECIMAL(15,2) NOT NULL,
    "transferredAt" DATE NOT NULL,
    "recordedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "voidedAt" TIMESTAMP(3),

    CONSTRAINT "Settlement_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Settlement_projectId_recordedAt_idx" ON "Settlement"("projectId", "recordedAt");

-- AddForeignKey
ALTER TABLE "ProjectPlan" ADD CONSTRAINT "ProjectPlan_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CategoryBudget" ADD CONSTRAINT "CategoryBudget_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CategoryBudget" ADD CONSTRAINT "CategoryBudget_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "ExpenseCategory"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ContributionShare" ADD CONSTRAINT "ContributionShare_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ContributionShare" ADD CONSTRAINT "ContributionShare_personId_fkey" FOREIGN KEY ("personId") REFERENCES "Person"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Settlement" ADD CONSTRAINT "Settlement_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Settlement" ADD CONSTRAINT "Settlement_payerId_fkey" FOREIGN KEY ("payerId") REFERENCES "Person"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Settlement" ADD CONSTRAINT "Settlement_recipientId_fkey" FOREIGN KEY ("recipientId") REFERENCES "Person"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "ProjectPlan" ADD CONSTRAINT plan_range CHECK (
  "months" BETWEEN 1 AND 36 AND "progress" > 0 AND "progress" <= 100 AND
  "remaining" >= 0 AND "contingency" BETWEEN 0 AND 100 AND "openingCash" >= 0 AND "monthlyInflow" >= 0
);
ALTER TABLE "CategoryBudget" ADD CONSTRAINT positive_allocation CHECK ("budget" >= 0);
ALTER TABLE "ContributionShare" ADD CONSTRAINT share_range CHECK ("weight" BETWEEN 0 AND 10000);
ALTER TABLE "Settlement" ADD CONSTRAINT settlement_valid CHECK ("amount" > 0 AND "payerId" <> "recipientId");
