import {protect} from "@/lib/auth"
import { plain } from "@/services/finance/money";
import { failure, InvalidEntry } from "@/services/finance/money";
import { NextResponse } from "next/server";
import { 
    updateFundingSource,
    toggleFundingSourceStatus,
} from "@/services/funding-sources/service";

async function handlePUT(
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

async function handlePATCH(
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
export const PUT=protect("EDITOR",handlePUT)

export const PATCH=protect("EDITOR",handlePATCH)
