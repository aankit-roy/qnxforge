import { Suspense } from "react";
import { ProjectDetailView } from "@/components/projects/project-detail-view";
import { Skeleton } from "@/components/ui/skeleton";

async function ProjectDetailLoader({
  params,
}: Pick<PageProps<"/projects/[id]">, "params">) {
  const { id } = await params;
  return <ProjectDetailView projectId={id} />;
}

export default function ProjectDetailPage(props: PageProps<"/projects/[id]">) {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <Skeleton className="h-24 w-full rounded-xl" />
          <Skeleton className="h-80 w-full rounded-xl" />
        </div>
      }
    >
      <ProjectDetailLoader params={props.params} />
    </Suspense>
  );
}
