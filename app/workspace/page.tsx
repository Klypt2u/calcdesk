import type { Metadata } from "next";
import WorkspaceClient from "@/components/workspace/WorkspaceClient";

export const metadata: Metadata = {
  title: "Workspace",
  robots: { index: false, follow: false },
};

export default function WorkspacePage() {
  return <WorkspaceClient />;
}
