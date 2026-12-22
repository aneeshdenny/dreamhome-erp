import { prisma } from "@/lib/prisma";
import { currentProject } from "@/services/finance/service";

function invalid(message: string) {
  return Response.json({ message }, { status: 400 });
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  if (!body) return invalid("Missing loan details.");
  const project = await currentProject();
  if (!project) return invalid("Create a project in Settings first.");
  const amount = Number(body.amount);
  if (!Number.isFinite(amount) || amount <= 0) return invalid("Enter a positive amount.");
  if (body.kind === "payment") {
    const name = typeof body.payer === "string" ? body.payer.trim() : "";
    const paidAt = new Date(body.date);
    if (!name || !body.loanId || !Number.isFinite(paidAt.getTime())) return invalid("Select a loan, payer and payment date.");
    const loan = await prisma.loan.findFirst({ where: { id: body.loanId, projectId: project.id } });
    if (!loan) return invalid("Loan not found.");
    await prisma.$transaction(async tx => {
      const person = await tx.person.findFirst({ where: { name } });
      await tx.loanPayment.create({ data: {
        amount, paidAt, loan: { connect: { id: loan.id } },
        person: person ? { connect: { id: person.id } } : { create: { name } },
      } });
    });
  } else if (body.kind === "loan") {
    const title = typeof body.title === "string" ? body.title.trim() : "";
    const interestRate = body.rate ? Number(body.rate) : null;
    const emiAmount = body.emi ? Number(body.emi) : null;
    if (!title || (interestRate !== null && (!Number.isFinite(interestRate) || interestRate < 0)) ||
      (emiAmount !== null && (!Number.isFinite(emiAmount) || emiAmount <= 0))) {
      return invalid("Check the loan name, interest rate and EMI.");
    }
    await prisma.loan.create({ data: { title, totalAmount: amount, interestRate, emiAmount, projectId: project.id } });
  } else return invalid("Choose a loan or repayment.");
  return Response.json({ success: true }, { status: 201 });
}
