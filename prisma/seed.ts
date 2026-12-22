import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

const adapter = new PrismaPg({
    connectionString: process.env.DATABASE_URL!,
});
const prisma = new PrismaClient({adapter,});

async function main() {
  await prisma.bankLine.deleteMany();
  await prisma.occurrence.deleteMany();
  await prisma.recurringRule.deleteMany();
  await prisma.delivery.deleteMany();
  await prisma.reportFile.deleteMany();
  await prisma.automationConfig.deleteMany();
  await prisma.categoryRule.deleteMany();
  await prisma.wagePayment.deleteMany();
  await prisma.attendance.deleteMany();
  await prisma.worker.deleteMany();
  await prisma.quotation.deleteMany();
  await prisma.stockMove.deleteMany();
  await prisma.material.deleteMany();
  await prisma.sitePhoto.deleteMany();
  await prisma.siteLog.deleteMany();
  await prisma.settlement.deleteMany();
  await prisma.contributionShare.deleteMany();
  await prisma.expensePayment.deleteMany();
  await prisma.contribution.deleteMany();
  await prisma.loanPayment.deleteMany();
  await prisma.expense.deleteMany();
  await prisma.fundingSource.deleteMany();
  await prisma.vendor.deleteMany();
  await prisma.constructionStage.deleteMany();
  await prisma.loan.deleteMany();
  await prisma.expenseCategory.deleteMany();
  await prisma.person.deleteMany();
  await prisma.project.deleteMany();

  const project = await prisma.project.create({
    data: {
      name: "Dream Home Construction",
      description: "Home construction ERP project",
      budget: 5000000,
    },
  });

  const legal = await prisma.expenseCategory.create({
    data: { name: "Legal & Documentation" },
  });

  const survey = await prisma.expenseCategory.create({
    data: { name: "Survey & Planning" },
  });

  const brinta = await prisma.person.create({
    data: { name: "Brinta" },
  });

  const brijin = await prisma.person.create({
    data: { name: "Brijin" },
  });

  await prisma.expense.create({
    data: {
      title: "Contour Survey",
      amount: 10000,
      paidAmount: 10000,
      dueAmount: 0,
      projectId: project.id,
      categoryId: survey.id,
      contributions: {
        create: [
          {
            amount: 5000,
            personId: brinta.id,
            paidAt: new Date(),
          },
          {
            amount: 5000,
            personId: brijin.id,
            paidAt: new Date(),
          },
        ],
      },
    },
  });

  await prisma.expense.create({
    data: {
      title: "Notary Attestation",
      amount: 2500,
      paidAmount: 1500,
      dueAmount: 1000,
      projectId: project.id,
      categoryId: legal.id,
    },
  });

  await prisma.loan.create({
    data: {
      title: "Initial Home Loan",
      totalAmount: 2000000,
      interestRate: 8.5,
      emiAmount: 25000,
      projectId: project.id,
    },
  });

  console.log("Database seeded successfully");
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });