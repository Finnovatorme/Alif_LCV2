"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import axios from "@/utils/axios";
import { vbValue } from "@/utils/dropDownApis";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AssetCaseContext, type AssetCaseScope } from "@/app/dashboard/Assets/AssetCaseScope";
import type { AssetCaseSelection } from "../caseSelection";
import RecoveryCase from "@/app/dashboard/Assets/_components/RecoveryCase";
import LegalNotice from "@/app/dashboard/Assets/_components/LegalNotice";
import RecoveryCompany from "@/app/dashboard/Assets/_components/RecoveryCompany";
import RecoveryDetails from "@/app/dashboard/Assets/_components/RecoveryDetails";
import RepossessedDetails from "@/app/dashboard/Assets/_components/RepossessedDetails";
import RegisterCertificate from "@/app/dashboard/Assets/_components/RegisterCertificate";

type ApiRecord = Record<string, unknown>;
const apiRoot = "https://demo.finnovator.com.sa:8015/api/Assets";
const assetVbCategories = [
  "vB_RECOVERYCASETYPE",
  "vB_RECOVERYCASECLASSIFICATION",
  "vB_LEGALNOTICEREASON",
  "vB_LEGALNOTICECHANNEL",
  "vB_ASSETRECOVERYCOMPANY",
  "vB_ASSETLOGISTICCOMPANY",
  "vB_ASSETSTOCKYARD",
  "vB_RECOVERYCERTIFICATEAUTHORITY",
];

function rowsFrom(value: unknown): ApiRecord[] {
  if (Array.isArray(value)) return value.filter((row) => row && typeof row === "object") as ApiRecord[];
  if (!value || typeof value !== "object") return [];
  const record = value as ApiRecord;
  for (const key of ["data", "Data", "DATA", "result", "Result", "items", "Items"]) {
    if (record[key] != null) return rowsFrom(record[key]);
  }
  return [];
}

function numberField(record: ApiRecord | undefined, key: string): number | undefined {
  if (!record) return undefined;
  const match = Object.keys(record).find((name) => name.toLowerCase() === key.toLowerCase());
  const value = match ? record[match] : undefined;
  if (value === null || value === undefined || value === "") return undefined;
  const number = Number(value);
  return Number.isFinite(number) ? number : undefined;
}

export default function CaseDetailsWorkspace({ selection }: { selection: AssetCaseSelection }) {
  const { tmcarecid, cifid, tctrecid } = selection;
  const valid = Number.isFinite(tmcarecid) && tmcarecid > 0 && Number.isFinite(cifid) && cifid > 0 &&
    Number.isFinite(tctrecid) && tctrecid >= 0;
  const [cases, setCases] = useState<ApiRecord[] | null>(null);
  const [companies, setCompanies] = useState<ApiRecord[]>([]);
  const [caseId, setCaseId] = useState<number>();
  const [companyId, setCompanyId] = useState<number>();
  const [error, setError] = useState("");
  const [companyError, setCompanyError] = useState(false);

  useEffect(() => {
    // Warm the shared VB cache so each tab can reuse its options when opened.
    void Promise.all(assetVbCategories.map((category) => vbValue(category)));
  }, []);

  const refresh = useCallback(async () => {
    if (!valid) return;
    setError("");
    const [caseResult, companyResult] = await Promise.allSettled([
      axios.get(`${apiRoot}/get-AssetRecoveryCase`),
      axios.get(`${apiRoot}/get-AssetRecoveryCompany`),
    ]);
    if (caseResult.status === "fulfilled") {
      setCases(rowsFrom(caseResult.value.data).filter((row) => {
        const transaction = numberField(row, "TCTRECID");
        return numberField(row, "TMCARECID") === tmcarecid && numberField(row, "CIFID") === cifid &&
          (transaction === undefined || transaction === tctrecid);
      }));
    } else {
      console.error("Could not load the asset recovery case", caseResult.reason);
      setError("Could not load the recovery case. Please retry.");
    }
    if (companyResult.status === "fulfilled") {
      setCompanies(rowsFrom(companyResult.value.data));
      setCompanyError(false);
    } else {
      console.error("Could not load recovery company assignments", companyResult.reason);
      setCompanyError(true);
    }
  }, [valid, tmcarecid, cifid, tctrecid]);

  useEffect(() => { void refresh(); }, [refresh]);

  const candidates = useMemo(() => (cases ?? []).filter((row) => (numberField(row, "TARCRECID") ?? 0) > 0), [cases]);
  const activeCase = candidates.length === 1 ? candidates[0] : candidates.find((row) => numberField(row, "TARCRECID") === caseId);
  const tarcrecid = numberField(activeCase, "TARCRECID");
  const assignments = useMemo(() => companies.filter((row) => numberField(row, "TARCRECID") === tarcrecid &&
    (numberField(row, "TARECCRECID") ?? 0) > 0), [companies, tarcrecid]);
  const activeCompanyId = assignments.length === 1 ? numberField(assignments[0], "TARECCRECID") :
    assignments.some((row) => numberField(row, "TARECCRECID") === companyId) ? companyId : undefined;

  const scope = useMemo<AssetCaseScope>(() => ({
    tmcarecid, tctrecid, cifid, tarcrecid,
    loanid: numberField(activeCase, "LOANID"),
    assetid: numberField(activeCase, "ASSETID"),
    onSaved: () => { void refresh(); },
  }), [tmcarecid, tctrecid, cifid, tarcrecid, activeCase, refresh]);
  const recoveryScope = useMemo(() => ({ ...scope, tareccrecid: activeCompanyId }), [scope, activeCompanyId]);

  if (!valid) return <p className="p-6" role="alert">Invalid pending case identifiers.</p>;
  return (
    <main className="space-y-5 p-4 md:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Asset Case Details</h1>
        </div>
        <Button variant="outline" asChild><Link href="/dashboard/Assets">Back to overview</Link></Button>
      </div>
      {error ? <div role="alert" className="space-x-3 text-destructive">{error}<Button variant="outline" onClick={() => void refresh()}>Retry</Button></div> :
        cases === null ? <p>Loading case…</p> : <>
          {candidates.length > 1 && <label className="flex items-center gap-2 text-sm">Recovery case
            <select className="rounded-md border bg-background px-3 py-2" value={caseId ?? ""} onChange={(event) => setCaseId(Number(event.target.value))}>
              <option value="" disabled>Select a recovery case</option>
              {candidates.map((row) => <option key={numberField(row, "TARCRECID")} value={numberField(row, "TARCRECID")}>Case {numberField(row, "TARCRECID")}</option>)}
            </select>
          </label>}
          <AssetCaseContext.Provider key={tarcrecid ?? "new"} value={scope}>
            <Tabs defaultValue="case" className="w-full">
              <TabsList className="h-auto w-full justify-start gap-1 overflow-x-auto p-1.5 group-data-[orientation=horizontal]/tabs:h-auto">
                {[["case", "Recovery Case"], ["notice", "Legal Notice"], ["company", "Asset Recovery Company"],
                  ["recovery", "Asset Recovery Details"], ["repossession", "Asset Repossessed Details"], ["certificate", "Asset Register Certificate"]]
                  .map(([id, label]) => <TabsTrigger key={id} value={id} className="h-11 flex-none px-4 text-base">{label}</TabsTrigger>)}
              </TabsList>
              <TabsContent value="case"><RecoveryCase /></TabsContent>
              {candidates.length > 1 && !tarcrecid ? <p className="text-sm text-muted-foreground">Select a recovery case to open the remaining forms.</p> : null}
              <TabsContent value="notice">{tarcrecid ? <LegalNotice /> : <p>Create or select a recovery case first.</p>}</TabsContent>
              <TabsContent value="company">{tarcrecid ? <RecoveryCompany /> : <p>Create or select a recovery case first.</p>}</TabsContent>
              <TabsContent value="recovery" className="space-y-3">
                {assignments.length > 1 && <label className="flex items-center gap-2 text-sm">Company assignment
                  <select className="rounded-md border bg-background px-3 py-2" value={activeCompanyId ?? ""} onChange={(event) => setCompanyId(Number(event.target.value))}>
                    <option value="" disabled>Select an assignment</option>
                    {assignments.map((row) => <option key={numberField(row, "TARECCRECID")} value={numberField(row, "TARECCRECID")}>Assignment {numberField(row, "TARECCRECID")}</option>)}
                  </select>
                </label>}
                {companyError ? <p role="alert">Could not load company assignments. <Button variant="outline" onClick={() => void refresh()}>Retry</Button></p> :
                  tarcrecid && activeCompanyId ? <AssetCaseContext.Provider key={activeCompanyId} value={recoveryScope}><RecoveryDetails /></AssetCaseContext.Provider> :
                    <p>Create or select a recovery case and company assignment first.</p>}
              </TabsContent>
              <TabsContent value="repossession">{tarcrecid ? <RepossessedDetails /> : <p>Create or select a recovery case first.</p>}</TabsContent>
              <TabsContent value="certificate">{tarcrecid ? <RegisterCertificate /> : <p>Create or select a recovery case first.</p>}</TabsContent>
            </Tabs>
          </AssetCaseContext.Provider>
        </>}
    </main>
  );
}
