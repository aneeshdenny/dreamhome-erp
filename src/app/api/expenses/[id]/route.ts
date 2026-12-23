import { protect } from "@/lib/auth";
import { plain, InvalidEntry, failure } from "@/services/finance/money";
import { NextResponse } from "next/server";
import { updateExpense, deleteExpense } from "@/services/expenses/service";

type RouteParams = {
  params: Promise<{
    id: string;
  }>;
};

async function handlePUT(request: Request, { params }: RouteParams) {
  try {
    const { id } = await params;
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object" || Array.isArray(body))
      return NextResponse.json(
        { success: false, message: "Provide a valid JSON object." },
        { status: 400 },
      );

    const amount = Number(body.amount);
    if (
      typeof body.title !== "string" ||
      !body.title.trim() ||
      amount >= 1e13 ||
      !Number.isSafeInteger(Math.round(amount * 100)) ||
      amount <= 0 ||
      Math.round(amount * 100) / 100 !== amount
    ) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Enter a title and positive amount with up to two decimal places",
        },
        {
          status: 400,
        },
      );
    }

    const expense = await updateExpense(id, {
      title: body.title,
      vendorId: body.vendorId,
      stageId: body.stageId,
      dueDate: body.dueDate,
      categoryId: body.categoryId,
      amount,
      note: body.note,
    });

    return NextResponse.json({
      success: true,
      data: plain(expense),
    });
  } catch (error) {
    if (error instanceof InvalidEntry) return failure(error);
    console.error(
      "Expense Update error:",
      error instanceof Error ? error.name : "Unexpected error",
    );

    return NextResponse.json(
      {
        success: false,
        message: "failed to update expense",
      },
      {
        status: 500,
      },
    );
  }
}

async function handleDELETE(request: Request, { params }: RouteParams) {
  try {
    const { id } = await params;
    await deleteExpense(id);
    return NextResponse.json({
      success: true,
      message: "Expense deleted successfully",
    });
  } catch (error) {
    if (error instanceof InvalidEntry) return failure(error);
    return failure(error);
  }
}
export const PUT = protect("EDITOR", handlePUT);

export const DELETE = protect("ADMIN", handleDELETE);
