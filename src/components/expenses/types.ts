import type { PaymentInfo } from "@/lib/tracking";
export type ExpensePayment = PaymentInfo & {
  id: string;
  amount: number;
  paidAt: string | Date;
  note?: string | null;

  fundingSource: {
    id: string;
    name: string;
    type: "HOME_LOAN" | "CONTRIBUTOR";
    isActive: boolean; loanId?: string|null;
  };
};

export type Receipt={id:string;name:string;size:number};
export type Expense = {
  vendorId?:string|null; vendor?:{name:string;phone:string|null}|null;
  stageId?:string|null;stage?:{name:string}|null;
  dueDate?:Date|string|null;
  receipts?:Receipt[];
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
