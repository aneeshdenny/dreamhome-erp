import { attachEmi } from "@/services/automation/recurring";
import { protect } from "@/lib/auth";
import { paymentInfo } from "@/services/expenses/tracking";
import { prisma } from "@/lib/prisma";
import { currentProject } from "@/services/finance/service";
import {
  amount,
  D,
  failure,
  InvalidEntry,
  plain,
} from "@/services/finance/money";
import { checkFunds, lockLoan, lockSource } from "@/services/finance/loans";

function loanTerms(rate: unknown, emi: unknown) {
  const provided = rate != null && rate !== "";
  if (
    provided &&
    (!/^\d{1,3}(\.\d{1,5})?$/.test(String(rate)) || Number(rate) > 100)
  )
    throw new InvalidEntry("Enter a rate from 0 to 100%.");
  return {
    interestRate: provided ? new D(String(rate)) : null,
    emiAmount: emi == null || emi === "" ? null : amount(emi),
  };
}

async function handlePOST(request: Request) {
  try {
    const body = await request.json().catch(() => null);
    const project = await currentProject();
    if (!project || !body)
      throw new InvalidEntry(
        "Create a project in Settings and check the form.",
      );
    const projectId = project.id;
    const result = await prisma.$transaction(async (tx) => {
      if (body.kind === "loan") {
        const title = String(body.title ?? "").trim();
        const totalAmount = amount(body.amount);
        const disbursed = amount(body.disbursed, true);
        if (!title || disbursed.gt(totalAmount))
          throw new InvalidEntry(
            "Enter a loan name and a disbursement within the sanctioned limit.",
          );
        return tx.loan.create({
          data: {
            title,
            projectId,
            totalAmount,
            disbursed,
            ...loanTerms(body.rate, body.emi),
          },
        });
      }
      const loanId = String(body.loanId ?? "");
      if (body.kind === "link") {
        if (!body.sourceId) throw new InvalidEntry("Select a source.");
        const source = await lockSource(tx, String(body.sourceId));
        if (
          source.projectId !== projectId ||
          source.type !== "HOME_LOAN" ||
          source.loanId
        )
          throw new InvalidEntry("Choose an unlinked home loan source.");
        const used = await tx.expensePayment.aggregate({
          where: {
            deletedAt: null,
            expense: { deletedAt: null },
            fundingSourceId: source.id,
          },
          _sum: { amount: true },
        });
        await checkFunds(tx, loanId, projectId, used._sum.amount ?? new D(0));
        return tx.fundingSource.update({
          where: { id: source.id },
          data: { loanId },
        });
      }
      const loan = await lockLoan(tx, loanId, projectId);
      if (body.kind === "terms") {
        if (body.rate == null || body.emi == null)
          throw new InvalidEntry(
            "Supply both terms or leave the fields blank.",
          );
        return tx.loan.update({
          where: { id: loanId },
          data: loanTerms(body.rate, body.emi),
        });
      }
      if (body.kind === "disburse") {
        const next = amount(body.disbursed, true);
        if (next.gt(loan.totalAmount) || next.lt(loan.disbursed ?? 0))
          throw new InvalidEntry(
            "Use a cumulative disbursement between the previous amount and the loan limit.",
          );
        return tx.loan.update({
          where: { id: loanId },
          data: { disbursed: next },
        });
      }
      if (!loan.disbursed)
        throw new InvalidEntry("Confirm the amount disbursed first.");
      const existing = loan.payments.find((p) => p.id === body.paymentId);
      if (body.kind === "split") {
        if (!existing || existing.principal !== null)
          throw new InvalidEntry("Select an unallocated payment.");
      } else if (
        body.kind !== "payment" ||
        existing ||
        loan.payments.some((p) => p.principal === null)
      ) {
        throw new InvalidEntry("Allocate any earlier repayments first.");
      }
      const total = existing?.amount ?? amount(body.amount);
      const principal = total.minus(amount(body.interest, true));
      const repaid = loan.payments.reduce(
        (s, p) => s.plus(p.principal ?? 0),
        new D(0),
      );
      if (principal.lt(0) || principal.plus(repaid).gt(loan.disbursed))
        throw new InvalidEntry("Check interest and remaining principal.");
      if (existing)
        return tx.loanPayment.update({
          where: { id: existing.id },
          data: { principal },
        });
      const paidAt = new Date(body.date);
      const person = await tx.person.findUnique({
        where: { id: String(body.personId ?? "") },
      });
      if (
        !person ||
        !/^\d{4}-\d{2}-\d{2}$/.test(body.date) ||
        !Number.isFinite(paidAt.getTime()) ||
        paidAt.toISOString().slice(0, 10) !== body.date
      ) {
        throw new InvalidEntry("Choose a payer and a valid date.");
      }
      const created = await tx.loanPayment.create({
        data: {
          loanId,
          amount: total,
          principal,
          paidAt,
          personId: person.id,
          ...paymentInfo(body),
        },
      });
      if (body.occurrenceId)
        await attachEmi(tx, String(body.occurrenceId), loanId, created.id);
      return created;
    });
    return Response.json(
      {
        success: true,
        data: plain(result),
        audit: body.kind + " " + result.id,
      },
      { status: 201 },
    );
  } catch (error) {
    return failure(error);
  }
}

export const POST = protect("EDITOR", handlePOST);
