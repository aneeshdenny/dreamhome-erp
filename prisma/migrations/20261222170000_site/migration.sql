-- CreateEnum
CREATE TYPE "StockDirection" AS ENUM ('RECEIVED', 'USED');

-- CreateEnum
CREATE TYPE "Shift" AS ENUM ('FULL', 'HALF', 'ABSENT');

-- AlterTable
ALTER TABLE "ConstructionStage" ADD COLUMN     "endDate" DATE,
ADD COLUMN     "progress" INTEGER DEFAULT 0,
ADD COLUMN     "startDate" DATE;

-- CreateTable
CREATE TABLE "StageUpdate" (
    "id" TEXT NOT NULL,
    "stageId" TEXT NOT NULL,
    "progress" INTEGER,
    "status" "StageStatus" NOT NULL,
    "author" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StageUpdate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SiteLog" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "stageId" TEXT,
    "date" DATE NOT NULL,
    "activity" TEXT NOT NULL,
    "weather" TEXT,
    "blockers" TEXT,
    "author" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "archivedAt" TIMESTAMP(3),

    CONSTRAINT "SiteLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SitePhoto" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "stageId" TEXT,
    "date" DATE NOT NULL,
    "caption" TEXT NOT NULL,
    "image" BYTEA NOT NULL,
    "thumbnail" BYTEA NOT NULL,
    "author" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "archivedAt" TIMESTAMP(3),

    CONSTRAINT "SitePhoto_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Material" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "unit" TEXT NOT NULL,
    "minimum" DECIMAL(15,3) NOT NULL,

    CONSTRAINT "Material_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StockMove" (
    "id" TEXT NOT NULL,
    "materialId" TEXT NOT NULL,
    "stageId" TEXT,
    "date" DATE NOT NULL,
    "direction" "StockDirection" NOT NULL,
    "quantity" DECIMAL(15,3) NOT NULL,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "archivedAt" TIMESTAMP(3),

    CONSTRAINT "StockMove_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Quotation" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "stageId" TEXT NOT NULL,
    "vendorId" TEXT NOT NULL,
    "scope" TEXT NOT NULL,
    "scopeKey" TEXT NOT NULL,
    "amount" DECIMAL(15,2) NOT NULL,
    "date" DATE NOT NULL,
    "validUntil" DATE,
    "terms" TEXT,
    "awardedAt" TIMESTAMP(3),
    "archivedAt" TIMESTAMP(3),

    CONSTRAINT "Quotation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Worker" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "trade" TEXT NOT NULL,
    "dailyRate" DECIMAL(15,2) NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "Worker_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Attendance" (
    "id" TEXT NOT NULL,
    "workerId" TEXT NOT NULL,
    "stageId" TEXT,
    "date" DATE NOT NULL,
    "shift" "Shift" NOT NULL,
    "dailyRate" DECIMAL(15,2) NOT NULL,
    "extra" DECIMAL(15,2) NOT NULL,
    "archivedAt" TIMESTAMP(3),

    CONSTRAINT "Attendance_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WagePayment" (
    "id" TEXT NOT NULL,
    "workerId" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "amount" DECIMAL(15,2) NOT NULL,
    "method" "PaymentMethod",
    "reference" VARCHAR(120),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "archivedAt" TIMESTAMP(3),

    CONSTRAINT "WagePayment_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "StageUpdate_stageId_createdAt_idx" ON "StageUpdate"("stageId", "createdAt");

-- CreateIndex
CREATE INDEX "SiteLog_projectId_date_idx" ON "SiteLog"("projectId", "date");

-- CreateIndex
CREATE INDEX "SitePhoto_projectId_date_idx" ON "SitePhoto"("projectId", "date");

-- CreateIndex
CREATE UNIQUE INDEX "Material_projectId_name_key" ON "Material"("projectId", "name");

-- CreateIndex
CREATE INDEX "StockMove_materialId_date_idx" ON "StockMove"("materialId", "date");

-- CreateIndex
CREATE INDEX "Quotation_projectId_stageId_scopeKey_idx" ON "Quotation"("projectId", "stageId", "scopeKey");

-- CreateIndex
CREATE INDEX "Worker_projectId_idx" ON "Worker"("projectId");

-- CreateIndex
CREATE INDEX "Attendance_workerId_date_idx" ON "Attendance"("workerId", "date");

-- CreateIndex
CREATE INDEX "WagePayment_workerId_date_idx" ON "WagePayment"("workerId", "date");

-- AddForeignKey
ALTER TABLE "StageUpdate" ADD CONSTRAINT "StageUpdate_stageId_fkey" FOREIGN KEY ("stageId") REFERENCES "ConstructionStage"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SiteLog" ADD CONSTRAINT "SiteLog_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SiteLog" ADD CONSTRAINT "SiteLog_stageId_fkey" FOREIGN KEY ("stageId") REFERENCES "ConstructionStage"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SitePhoto" ADD CONSTRAINT "SitePhoto_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SitePhoto" ADD CONSTRAINT "SitePhoto_stageId_fkey" FOREIGN KEY ("stageId") REFERENCES "ConstructionStage"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Material" ADD CONSTRAINT "Material_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StockMove" ADD CONSTRAINT "StockMove_materialId_fkey" FOREIGN KEY ("materialId") REFERENCES "Material"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StockMove" ADD CONSTRAINT "StockMove_stageId_fkey" FOREIGN KEY ("stageId") REFERENCES "ConstructionStage"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Quotation" ADD CONSTRAINT "Quotation_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Quotation" ADD CONSTRAINT "Quotation_stageId_fkey" FOREIGN KEY ("stageId") REFERENCES "ConstructionStage"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Quotation" ADD CONSTRAINT "Quotation_vendorId_fkey" FOREIGN KEY ("vendorId") REFERENCES "Vendor"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Worker" ADD CONSTRAINT "Worker_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Attendance" ADD CONSTRAINT "Attendance_workerId_fkey" FOREIGN KEY ("workerId") REFERENCES "Worker"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Attendance" ADD CONSTRAINT "Attendance_stageId_fkey" FOREIGN KEY ("stageId") REFERENCES "ConstructionStage"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WagePayment" ADD CONSTRAINT "WagePayment_workerId_fkey" FOREIGN KEY ("workerId") REFERENCES "Worker"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Existing in-progress stages have no measured percentage yet.
UPDATE "ConstructionStage" SET "progress" = CASE WHEN status='COMPLETED' THEN 100 WHEN status='PLANNED' THEN 0 END;
ALTER TABLE "ConstructionStage" ADD CONSTRAINT stage_schedule CHECK (
  ("startDate" IS NULL) = ("endDate" IS NULL) AND "startDate" <= "endDate"
), ADD CONSTRAINT stage_percent CHECK (
  (status='PLANNED' AND progress IS NOT NULL AND progress=0) OR
  (status='COMPLETED' AND progress IS NOT NULL AND progress=100) OR
  (status='IN_PROGRESS' AND (progress IS NULL OR progress BETWEEN 1 AND 99))
);
ALTER TABLE "StockMove" ADD CONSTRAINT move_positive CHECK (quantity>0);
ALTER TABLE "Material" ADD CONSTRAINT minimum_nonnegative CHECK (minimum>=0);
ALTER TABLE "Quotation" ADD CONSTRAINT quote_valid CHECK (amount>0 AND date<="validUntil");
CREATE UNIQUE INDEX one_award ON "Quotation" ("projectId","stageId","scopeKey") WHERE "awardedAt" IS NOT NULL;
ALTER TABLE "Worker" ADD CONSTRAINT rate_positive CHECK ("dailyRate">0);
ALTER TABLE "Attendance" ADD CONSTRAINT attendance_valid CHECK ("dailyRate">0 AND extra>=0 AND (shift<>'ABSENT' OR extra=0));
CREATE UNIQUE INDEX one_shift ON "Attendance" ("workerId",date) WHERE "archivedAt" IS NULL;
ALTER TABLE "WagePayment" ADD CONSTRAINT wage_positive CHECK (amount>0);
