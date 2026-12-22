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



type DashboardSummaryResponse = {
  success: boolean;
  data: {
    totalBudget: number;
    totalExpenses: number;
    totalLoans: number;
    totalContributions: number;
  };
};

type ExpenseResponse = {
  success: boolean;
  data: {
    id: string;
    title: string;
    amount: number;
    paidAmount: number;
    dueAmount: number | null;
    category: {
      name: string;
    } | null;
  }[];
};

async function getDashboardSummary() {
  const response = await fetch("http://localhost:3000/api/dashboard/summary", {
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error("Failed to fetch dashboard summary");
  }

  const result: DashboardSummaryResponse = await response.json();

  return result.data;
}

async function getExpenses() {
  const response = await fetch("http://localhost:3000/api/expenses", {
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error("Failed to fetch expenses");
  }

  const result: ExpenseResponse = await response.json();
  return result.data;

}

function formatCurrency(amount: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amount);
}

export default async function Home() {
  const [summary, expenses] = await Promise.all([
    getDashboardSummary(),
    getExpenses(),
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
            <CardTitle>Total Loans</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold">
              {formatCurrency(summary.totalLoans)}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Contributions</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold">
              {formatCurrency(summary.totalContributions)}
            </p>
          </CardContent>
        </Card>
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