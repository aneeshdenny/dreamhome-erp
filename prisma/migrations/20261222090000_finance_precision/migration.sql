BEGIN;
ALTER TABLE "Project" ALTER COLUMN "budget" TYPE DECIMAL(15,2) USING "budget"::numeric(15,2);
ALTER TABLE "Expense" ALTER COLUMN "amount" TYPE DECIMAL(15,2) USING "amount"::numeric(15,2);
ALTER TABLE "Expense" ALTER COLUMN "paidAmount" TYPE DECIMAL(15,2) USING "paidAmount"::numeric(15,2);
ALTER TABLE "Expense" ALTER COLUMN "dueAmount" TYPE DECIMAL(15,2) USING "dueAmount"::numeric(15,2);
ALTER TABLE "Contribution" ALTER COLUMN "amount" TYPE DECIMAL(15,2) USING "amount"::numeric(15,2);
ALTER TABLE "Loan" ALTER COLUMN "totalAmount" TYPE DECIMAL(15,2) USING "totalAmount"::numeric(15,2);
ALTER TABLE "Loan" ALTER COLUMN "interestRate" TYPE DECIMAL(9,5) USING "interestRate"::numeric(9,5);
ALTER TABLE "Loan" ALTER COLUMN "emiAmount" TYPE DECIMAL(15,2) USING "emiAmount"::numeric(15,2);
ALTER TABLE "LoanPayment" ALTER COLUMN "amount" TYPE DECIMAL(15,2) USING "amount"::numeric(15,2);
ALTER TABLE "ExpensePayment" ALTER COLUMN "amount" TYPE DECIMAL(15,2) USING "amount"::numeric(15,2);
ALTER TABLE "Loan" ADD COLUMN "disbursed" DECIMAL(15,2),
  ADD CONSTRAINT loan_limit CHECK ("disbursed" BETWEEN 0 AND "totalAmount");
ALTER TABLE "LoanPayment" ADD COLUMN "principal" DECIMAL(15,2),
  ADD CONSTRAINT principal_limit CHECK ("principal" BETWEEN 0 AND "amount");
-- Only pre-upgrade payments may be duplicate entries from the old ledger.
ALTER TABLE "ExpensePayment" ADD COLUMN "predatesReconciliation" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "ExpensePayment" ALTER COLUMN "predatesReconciliation" SET DEFAULT false;
ALTER TABLE "Contribution" ADD COLUMN "reconciledPaymentId" TEXT;
CREATE UNIQUE INDEX "Contribution_reconciledPaymentId_key" ON "Contribution"("reconciledPaymentId");
ALTER TABLE "FundingSource"
  ADD COLUMN "loanId" TEXT REFERENCES "Loan"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD COLUMN "personId" TEXT REFERENCES "Person"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT source_kind CHECK (("loanId" IS NULL OR type = 'HOME_LOAN')
    AND ("personId" IS NULL OR type = 'CONTRIBUTOR'));

-- Reuse an existing identity only when a contributor name has exactly one match.
UPDATE "FundingSource" f SET "personId" = p.id
FROM (SELECT lower(trim(name)) AS key, min(id) AS id FROM "Person"
      GROUP BY lower(trim(name)) HAVING count(*) = 1) p
WHERE f.type = 'CONTRIBUTOR' AND lower(trim(f.name)) = p.key;
INSERT INTO "Person" (id, name)
SELECT 'source-' || id, name FROM "FundingSource" WHERE type = 'CONTRIBUTOR' AND "personId" IS NULL;
UPDATE "FundingSource" SET "personId" = 'source-' || id WHERE type = 'CONTRIBUTOR' AND "personId" IS NULL;

UPDATE "Expense" SET "dueAmount" = "amount" - "paidAmount";
COMMIT;
