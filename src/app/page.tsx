import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

import { summary as getDashboardSummary } from "@/services/finance/service";
import { prisma } from "@/lib/prisma";
import { formatCurrency } from "@/lib/formatters";

export const dynamic = "force-dynamic";

export default async function Home() {
  const [summary, expenses] = await Promise.all([
    getDashboardSummary(),
    prisma.expense.findMany({
      orderBy: { createdAt: "desc" },
      take: 10,
      include: { category: true },
    }),
  ]);

  return (
    <div className="flex-1 bg-zinc-100 p-6">
      <div className="mb-8">
        <h1 className="text-3xl font-bold tracking-tight">DreamHome ERP</h1>

        <p className="text-zinc-500">Construction & Financial Dashboard</p>
      </div>

      <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-4">
        <Card>
          <CardHeader>
            <CardTitle>Total Budget</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold">
              {formatCurrency(summary.totalBudget)}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Total Expenses</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold">
              {formatCurrency(summary.totalExpenses)}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Sanctioned loans</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold">
              {formatCurrency(summary.totalLoans)}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Contributions incl. EMIs</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold">
              {formatCurrency(summary.totalContributions)}
            </p>
          </CardContent>
        </Card>
      </div>
      <div className="mt-6 rounded-lg border bg-white p-4">
        Outstanding principal · {summary.outstandingPrincipal === null ? "Confirm loan disbursements and EMI splits" : formatCurrency(summary.outstandingPrincipal)}
        {summary.pendingMatches > 0 && <p>{summary.pendingMatches} possible duplicate contributions excluded pending review.</p>}
      </div>
      <Card className="mt-8">
        <CardHeader>
          <CardTitle>Recent Expenses</CardTitle>
        </CardHeader>

        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Title</TableHead>
                <TableHead>Category</TableHead>
                <TableHead className="text-right">Amount</TableHead>
              </TableRow>
            </TableHeader>

            <TableBody>
              {expenses.map((expense) => (
                <TableRow key={expense.id}>
                  <TableCell className="font-medium">{expense.title}</TableCell>
                  <TableCell>{expense.category?.name ?? "-"}</TableCell>
                  <TableCell className="text-right">
                    {formatCurrency(expense.amount)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}