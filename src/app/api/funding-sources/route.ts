import { plain, failure, InvalidEntry } from "@/services/finance/money";
import { NextResponse } from "next/server";
import { createFundingSource, getFundingSources } from "@/services/funding-sources/service";

export async function GET() {
    try {
        const fundingSources = await getFundingSources();

        return NextResponse.json({
            success: true,
            data: plain(fundingSources),
        });
    } catch (error) {
        console.error("Funding sources fetch error:", error);

        return NextResponse.json(
            {
                success: false,
                message: "Failed to load funding sources",
            },
            {
                status: 500
            }
        );
    }
}

export async function POST(request: Request) {
    try {
        const body = await request.json();

        if(!body.name || !body.type) {
            return NextResponse.json(
                {
                    success: false,
                    message: "Name and type are required",
                },
                {
                    status: 400
                }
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
                status: 201
            }
        );
    } catch (error) {
        if (error instanceof InvalidEntry) return failure(error);
        console.error("funding source create error:", error);

        return NextResponse.json(
            {
                success: false,
                message: "Failed to create funding source",
            },
            {
                status: 500
            }
        );
    }
}