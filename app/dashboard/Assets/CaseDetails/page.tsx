"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { readAssetCaseSelection, type AssetCaseSelection } from "../caseSelection";
import CaseDetailsWorkspace from "./CaseDetailsWorkspace";

export default function AssetCaseDetailsPage() {
  const [selection, setSelection] = useState<AssetCaseSelection | null | undefined>(undefined);
  useEffect(() => { setSelection(readAssetCaseSelection()); }, []);

  if (selection === undefined) return <p className="p-6">Loading case…</p>;
  if (!selection) return (
    <main className="space-y-4 p-6">
      <p role="alert">Select a case from Assets Overview to continue.</p>
      <Button variant="outline" asChild><Link href="/dashboard/Assets">Back to overview</Link></Button>
    </main>
  );
  return <CaseDetailsWorkspace selection={selection} />;
}
