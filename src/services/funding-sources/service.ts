import { FundingSourceType } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export type CreateFundingSourceInput = {
    name: string;
    type: FundingSourceType;
};

export type UpdateFundingSourceInput = {
  name: string;
  type: "HOME_LOAN" | "CONTRIBUTOR";
};

export async function getFundingSources() {
    return prisma.fundingSource.findMany({
        orderBy: {
            createdAt: "desc",
        },
        include: {
            project: true,
            payments: true,
        },
    });
}

export async function createFundingSource(
    input: CreateFundingSourceInput
) {
    const project = await prisma.project.findFirst({
        orderBy: {
            createdAt: "asc",
        },
    });

    if(!project) {
        throw new Error("No project found. Please create a project first");
    }

    return prisma.fundingSource.create({
        data: {
            name: input.name,
            type: input.type,
            projectId: project.id,
        },
    });
}

export async function updateFundingSource(
    id: string,
    input: UpdateFundingSourceInput
) {
    return prisma.fundingSource.update({
        where: {
            id,
        },
        data: {
            name: input.name,
            type: input.type,
        },
        include: {
            project: true,
            payments: true,
        },
    });
}

export async function toggleFundingSourceStatus(
    id: string,
    isActive: boolean
) {
    return prisma.fundingSource.update({
        where: {
            id,
        },
        data: {
            isActive,
        },
        include: {
            project: true,
            payments: true,
        },
    });
}
