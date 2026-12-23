import { protect } from "@/lib/auth";
import { plain, failure, InvalidEntry } from "@/services/finance/money";
import { NextResponse } from "next/server";
import {
  createFundingSource,
  getFundingSources,
} from "@/services/funding-sources/service";

async function handleGET() {
  try {
    const fundingSources = await getFundingSources();

    return NextResponse.json({
      success: true,
      data: plain(fundingSources),
    });
  } catch (error) {
    console.error(
      "Funding sources fetch error:",
      error instanceof Error ? error.name : "Unexpected error",
    );

    return NextResponse.json(
      {
        success: false,
        message: "Failed to load funding sources",
      },
      {
        status: 500,
      },
    );
  }
}

async function handlePOST(request: Request) {
  try {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object" || Array.isArray(body))
      return NextResponse.json(
        { success: false, message: "Provide a valid JSON object." },
        { status: 400 },
      );

    if (!body.name || !body.type) {
      return NextResponse.json(
        {
          success: false,
          message: "Name and type are required",
        },
        {
          status: 400,
        },
      );
    }

    const fundingSource = await createFundingSource({
      name: body.name,
      type: body.type,
    });

    return NextResponse.json(
      {
        success: true,
        data: plain(fundingSource),
      },
      {
        status: 201,
      },
    );
  } catch (error) {
    if (error instanceof InvalidEntry) return failure(error);
    console.error(
      "funding source create error:",
      error instanceof Error ? error.name : "Unexpected error",
    );

    return NextResponse.json(
      {
        success: false,
        message: "Failed to create funding source",
      },
      {
        status: 500,
      },
    );
  }
}
export const GET = protect("VIEWER", handleGET);

export const POST = protect("EDITOR", handlePOST);
