import type { Prisma } from "@prisma/client";
import { readLedger } from "../finance/service";
import { D, sum, type Money } from "../finance/money";

type Member = {
  id: string;
  name: string;
  paid: Money;
  sent: Money;
  received: Money;
  weight: number;
};
export function settle(members: Member[]) {
  const total = sum(members.map((m) => ({ amount: m.paid })));
  const weight = members.reduce((s, m) => s + m.weight, 0);
  if (!weight)
    return {
      total,
      people: members.map((m) => ({
        ...m,
        target: new D(0),
        net: m.paid.plus(m.sent).minus(m.received),
        balance: null,
      })),
      suggestions: [],
      weight,
    };
  // Allocate whole paise first, then give remaining paise to the largest
  // fractional remainders. The ID tie-break keeps the result stable.
  const cents = BigInt(total.mul(100).toFixed(0));
  const ranked = members
    .map((m) => {
      const numerator = cents * BigInt(m.weight);
      return {
        member: m,
        units: numerator / BigInt(weight),
        fraction: Number(numerator % BigInt(weight)),
      };
    })
    .sort(
      (a, b) =>
        b.fraction - a.fraction || a.member.id.localeCompare(b.member.id),
    );
  const leftovers = Number(
    cents - ranked.reduce((s, m) => s + m.units, BigInt(0)),
  );
  const people = ranked
    .map(({ member, units }, i) => {
      const target = new D(
        (units + BigInt(i < leftovers ? 1 : 0)).toString(),
      ).div(100);
      const net = member.paid.plus(member.sent).minus(member.received);
      return { ...member, target, net, balance: net.minus(target) };
    })
    .sort((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id));
  const queue = (positive: boolean) =>
    people
      .filter((p) => (positive ? p.balance.gt(0) : p.balance.lt(0)))
      .map((p) => ({ id: p.id, name: p.name, left: p.balance.abs() }))
      .sort((a, b) => b.left.cmp(a.left));
  const debtors = queue(false),
    creditors = queue(true);
  const suggestions: {
    payerId: string;
    recipientId: string;
    from: string;
    to: string;
    amount: Money;
  }[] = [];
  let i = 0,
    j = 0;
  while (i < debtors.length && j < creditors.length) {
    const payer = debtors[i],
      recipient = creditors[j];
    const amount = D.min(payer.left, recipient.left);
    suggestions.push({
      payerId: payer.id,
      recipientId: recipient.id,
      from: payer.name,
      to: recipient.name,
      amount,
    });
    payer.left = payer.left.minus(amount);
    recipient.left = recipient.left.minus(amount);
    if (payer.left.isZero()) i++;
    if (recipient.left.isZero()) j++;
  }
  return { total, people, suggestions, weight };
}

export async function settlementSnapshot(
  tx: Prisma.TransactionClient,
  projectId: string,
) {
  const [ledger, sources, shares, history] = await Promise.all([
    readLedger(tx, projectId),
    tx.fundingSource.findMany({
      where: { projectId, isActive: true, type: "CONTRIBUTOR" },
      select: { person: true },
    }),
    tx.contributionShare.findMany({
      where: { projectId },
      include: { person: true },
    }),
    tx.settlement.findMany({
      where: { projectId },
      include: { payer: true, recipient: true },
      orderBy: { recordedAt: "desc" },
    }),
  ]);
  const members = new Map<string, Member>();
  function entry(person: { id: string; name: string }) {
    let member = members.get(person.id);
    if (!member) {
      member = {
        id: person.id,
        name: person.name,
        weight: 1,
        paid: new D(0),
        sent: new D(0),
        received: new D(0),
      };
      members.set(person.id, member);
    }
    return member;
  }
  for (const s of sources) if (s.person) entry(s.person);
  for (const s of shares) entry(s.person).weight = s.weight;
  for (const r of ledger.rows) {
    const m = entry(r.person);
    m.paid = m.paid.plus(r.amount);
  }
  for (const t of history)
    if (!t.voidedAt) {
      const from = entry(t.payer),
        to = entry(t.recipient);
      from.sent = from.sent.plus(t.amount);
      to.received = to.received.plus(t.amount);
    }
  return {
    ...settle([...members.values()]),
    history,
    pending: ledger.pending.filter((c) => c.matches.length).length,
  };
}
export type SettlementView = Awaited<ReturnType<typeof settlementSnapshot>>;
