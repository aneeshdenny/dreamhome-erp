import { plain } from "@/services/finance/money";
import { failure, InvalidEntry } from "@/services/finance/money";
import { NextResponse } from "next/server";
import { 
    updateFundingSource,
    toggleFundingSourceStatus,
} from "@/services/funding-sources/service";

export async function PUT(
    request: Request,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id } = await params;
        const body = await request.json();

        const fundingSource = await updateFundingSource(id, {
            name: body.name,
            type: body.type,
        });

        return NextResponse.json({
            success: true,
            data: plain(fundingSource),
        });
    } catch (error) {
        if (error instanceof InvalidEntry) return failure(error);
        console.error("Funding source update error:", error);

        return NextResponse.json(
            {
                success: false,
                message: "Failed to update funding source",
            },
            {
                status: 500,
            }
        );
    }
}

export async function PATCH(
    request: Request,
    { params }: { params: Promise<{ id: string }>}
) {
    try {
        const { id } = await params;
        const body = await request.json();

        const fundingSource = await toggleFundingSourceStatus(
            id,
            body.isActive
        );

        return NextResponse.json({
            success: true,
            data: plain(fundingSource),
        });
    } catch (error) {
        console.error("Funding source status update error:", error);

        return NextResponse.json(
            {
                success: false,
                message: "Failed to update fundin source status",
            },
            {
                status: 500,
            }
        );
    }
}