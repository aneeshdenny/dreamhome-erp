import "dotenv/config";
import { db } from "../src/lib/prisma";

async function main() {
  if (process.env.NODE_ENV === "production") {
    throw new Error("Sample data is disabled in production.");
  }

  await db.$transaction(
    async (prisma) => {
      await prisma.$executeRaw`SELECT pg_advisory_xact_lock(781902)`;
      if (
        (await prisma.project.count()) ||
        (await prisma.person.count()) ||
        (await prisma.expenseCategory.count())
      ) {
        throw new Error(
          "Sample data requires an empty project database. No records changed.",
        );
      }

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
    },
    { isolationLevel: "Serializable" },
  );
  console.log("Created sample project.");
}

main()
  .catch((error) => {
    console.error(
      error instanceof Error ? error.message : "Sample data failed.",
    );
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
