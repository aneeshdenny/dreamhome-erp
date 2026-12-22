export type ExpensePayment = {
  id: string;
  amount: number;
  paidAt: string | Date;
  note?: string | null;

  fundingSource: {
    id: string;
    name: string;
    type: "HOME_LOAN" | "CONTRIBUTOR";
    isActive: boolean;
  };
};

export type Expense = {
  id: string;
  title: string;
  amount: number;
  paidAmount: number;
  dueAmount: number | null;
  note?: string | null;
  createdAt: string | Date;
  updatedAt: string | Date;
  categoryId?: string | null;

  category?: {
    name: string;
  } | null;

  payments?: ExpensePayment[];
};
