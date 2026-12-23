import { T } from "@/components/mobile/language";
import Link from "next/link";
import {
  ChartGantt,
  NotebookPen,
  Boxes,
  FileText,
  Camera,
  HardHat,
  ContactRound,
} from "lucide-react";
import { requirePage } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { currentProject } from "@/services/finance/service";
import { today } from "@/services/site/common";
import { FinancePage } from "@/components/finance";
import { Timeline, Directory } from "@/components/site/timeline";
import { Journal } from "@/components/site/journal";
import { Materials } from "@/components/site/materials";
import { Quotes } from "@/components/site/quotes";
import { Labour } from "@/components/site/labour";
import type { Filter } from "@/components/site/controls";

const tabs = [
  ["timeline", "Timeline", ChartGantt],
  ["log", "Daily log", NotebookPen],
  ["materials", "Materials", Boxes],
  ["quotes", "Quotations", FileText],
  ["photos", "Photos", Camera],
  ["labour", "Labour", HardHat],
  ["directory", "Vendors", ContactRound],
] as const;

export default async function Construction({
  searchParams,
}: {
  searchParams: Promise<Filter>;
}) {
  const { role } = await requirePage("VIEWER");
  const project = await currentProject();
  if (!project)
    return (
      <FinancePage
        title="Construction"
        intro="Set up the project before recording site work."
      >
        {role === "ADMIN" && (
          <Link href="/settings">
            <T text="Open Settings" />
          </Link>
        )}
      </FinancePage>
    );
  const projectId = project.id;
  const filter = await searchParams;
  const view = tabs.find((t) => t[0] === filter.view)?.[0] ?? "timeline";
  const stages = await prisma.constructionStage.findMany({
    where: { projectId },
    orderBy: [{ startDate: { sort: "asc", nulls: "last" } }, { name: "asc" }],
  });
  const site = {
    projectId,
    stages,
    today: today(),
    canEdit: role !== "VIEWER",
    admin: role === "ADMIN",
  };
  return (
    <FinancePage
      title="Construction"
      intro={project.name + " · Site records · " + site.today + " (IST)"}
    >
      <nav
        aria-label="Construction"
        className="flex flex-wrap gap-1 rounded-xl border bg-white p-1.5"
      >
        {tabs.map(([key, name, Icon]) => (
          <Link
            key={key}
            className="inline-flex flex-auto items-center justify-center gap-2 rounded-lg px-2.5 py-2.5 text-sm font-medium text-slate-600 hover:bg-teal-50 aria-[current=page]:bg-teal-800 aria-[current=page]:text-white"
            aria-current={key === view ? "page" : undefined}
            href={"/construction?view=" + key}
          >
            <Icon size={16} />
            <T text={name} />
          </Link>
        ))}
      </nav>
      {view === "timeline" && <Timeline site={site} />}
      {view === "directory" && <Directory site={site} />}
      {(view === "log" || view === "photos") && (
        <Journal site={site} filter={filter} view={view} />
      )}
      {view === "materials" && <Materials site={site} />}
      {view === "quotes" && <Quotes site={site} />}
      {view === "labour" && <Labour site={site} />}
    </FinancePage>
  );
}
