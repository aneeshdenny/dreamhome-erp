-- CreateTable
CREATE TABLE "CategoryRule" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "categoryId" TEXT NOT NULL,
    "keyword" TEXT NOT NULL,

    CONSTRAINT "CategoryRule_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RecurringRule" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "amount" DECIMAL(15,2) NOT NULL,
    "loanId" TEXT,
    "categoryId" TEXT,
    "weekly" BOOLEAN NOT NULL DEFAULT false,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "starts" DATE NOT NULL,
    "ends" DATE,
    "nextDate" DATE NOT NULL,

    CONSTRAINT "RecurringRule_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Occurrence" (
    "id" TEXT NOT NULL,
    "ruleId" TEXT NOT NULL,
    "due" DATE NOT NULL,
    "expenseId" TEXT,
    "paymentId" TEXT,
    "skipped" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "Occurrence_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AutomationConfig" (
    "projectId" TEXT NOT NULL,
    "reminderEmail" TEXT,
    "whatsapp" TEXT,
    "leadDays" INTEGER NOT NULL DEFAULT 3,
    "reportFrequency" TEXT,
    "reportFormat" TEXT NOT NULL DEFAULT 'pdf',
    "reportEmail" TEXT,
    "checkedAt" TIMESTAMP(3),

    CONSTRAINT "AutomationConfig_pkey" PRIMARY KEY ("projectId")
);

-- CreateTable
CREATE TABLE "ReportFile" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "periodStart" DATE NOT NULL,
    "periodEnd" DATE NOT NULL,
    "format" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "content" BYTEA NOT NULL,

    CONSTRAINT "ReportFile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Delivery" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "job" TEXT NOT NULL,
    "channel" TEXT NOT NULL,
    "destination" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "message" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Delivery_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BankLine" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "account" TEXT NOT NULL,
    "fingerprint" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "description" TEXT NOT NULL,
    "reference" TEXT,
    "amount" DECIMAL(15,2) NOT NULL,
    "ignored" BOOLEAN NOT NULL DEFAULT false,
    "expensePaymentId" TEXT,
    "loanPaymentId" TEXT,

    CONSTRAINT "BankLine_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "CategoryRule_projectId_keyword_key" ON "CategoryRule"("projectId", "keyword");

-- CreateIndex
CREATE INDEX "RecurringRule_projectId_active_nextDate_idx" ON "RecurringRule"("projectId", "active", "nextDate");

-- CreateIndex
CREATE UNIQUE INDEX "Occurrence_expenseId_key" ON "Occurrence"("expenseId");

-- CreateIndex
CREATE UNIQUE INDEX "Occurrence_paymentId_key" ON "Occurrence"("paymentId");

-- CreateIndex
CREATE UNIQUE INDEX "Occurrence_ruleId_due_key" ON "Occurrence"("ruleId", "due");

-- CreateIndex
CREATE UNIQUE INDEX "ReportFile_projectId_periodStart_periodEnd_format_key" ON "ReportFile"("projectId", "periodStart", "periodEnd", "format");

-- CreateIndex
CREATE UNIQUE INDEX "Delivery_projectId_job_channel_key" ON "Delivery"("projectId", "job", "channel");

-- CreateIndex
CREATE UNIQUE INDEX "BankLine_expensePaymentId_key" ON "BankLine"("expensePaymentId");

-- CreateIndex
CREATE UNIQUE INDEX "BankLine_loanPaymentId_key" ON "BankLine"("loanPaymentId");

-- CreateIndex
CREATE INDEX "BankLine_projectId_date_idx" ON "BankLine"("projectId", "date");

-- CreateIndex
CREATE UNIQUE INDEX "BankLine_projectId_account_fingerprint_key" ON "BankLine"("projectId", "account", "fingerprint");

-- AddForeignKey
ALTER TABLE "CategoryRule" ADD CONSTRAINT "CategoryRule_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CategoryRule" ADD CONSTRAINT "CategoryRule_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "ExpenseCategory"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RecurringRule" ADD CONSTRAINT "RecurringRule_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RecurringRule" ADD CONSTRAINT "RecurringRule_loanId_fkey" FOREIGN KEY ("loanId") REFERENCES "Loan"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RecurringRule" ADD CONSTRAINT "RecurringRule_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "ExpenseCategory"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Occurrence" ADD CONSTRAINT "Occurrence_ruleId_fkey" FOREIGN KEY ("ruleId") REFERENCES "RecurringRule"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Occurrence" ADD CONSTRAINT "Occurrence_expenseId_fkey" FOREIGN KEY ("expenseId") REFERENCES "Expense"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Occurrence" ADD CONSTRAINT "Occurrence_paymentId_fkey" FOREIGN KEY ("paymentId") REFERENCES "LoanPayment"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AutomationConfig" ADD CONSTRAINT "AutomationConfig_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReportFile" ADD CONSTRAINT "ReportFile_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Delivery" ADD CONSTRAINT "Delivery_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BankLine" ADD CONSTRAINT "BankLine_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BankLine" ADD CONSTRAINT "BankLine_expensePaymentId_fkey" FOREIGN KEY ("expensePaymentId") REFERENCES "ExpensePayment"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BankLine" ADD CONSTRAINT "BankLine_loanPaymentId_fkey" FOREIGN KEY ("loanPaymentId") REFERENCES "LoanPayment"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "RecurringRule" ADD CONSTRAINT recurring_valid CHECK (
  amount>0 AND "starts"<="ends" AND ("loanId" IS NULL OR ("categoryId" IS NULL AND NOT weekly))
);
CREATE UNIQUE INDEX one_emi_rule ON "RecurringRule" ("loanId") WHERE active AND "loanId" IS NOT NULL;
ALTER TABLE "Occurrence" ADD CONSTRAINT one_link CHECK (num_nonnulls("expenseId","paymentId")<=1);
ALTER TABLE "BankLine" ADD CONSTRAINT one_match CHECK (amount>0 AND num_nonnulls("expensePaymentId","loanPaymentId")<=1 AND
  (NOT ignored OR ("expensePaymentId" IS NULL AND "loanPaymentId" IS NULL)));
ALTER TABLE "AutomationConfig" ADD CONSTRAINT automation_valid CHECK (
 "leadDays" BETWEEN 0 AND 30 AND "reportFormat" IN ('pdf','xlsx') AND "reportFrequency" IN ('weekly','monthly')
);
