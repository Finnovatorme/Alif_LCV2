"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import type { ColumnDef } from "@tanstack/react-table";
import { isAxiosError } from "axios";
import { toast } from "sonner";
import axios from "@/utils/axios";
import { useAuth } from "@/hooks/useAuth";
import { ReusableDataTable } from "@/components/FormComponent/DataGrid";
import { Button } from "@/components/ui/button";
import { saveAssetCaseSelection, type AssetCaseSelection } from "./caseSelection";

type CaseRow = Record<string, unknown> & { id: string };
const apiBase = "https://demo.finnovator.com.sa:8015";

function field(row: Record<string, unknown>, key: string): unknown {
  const match = Object.keys(row).find((name) => name.toUpperCase() === key);
  return match ? row[match] : undefined;
}

function extractRows(value: unknown): Record<string, unknown>[] {
  if (Array.isArray(value)) return value.filter((item) => item && typeof item === "object");
  if (!value || typeof value !== "object") return [];
  const record = value as Record<string, unknown>;
  for (const key of ["data", "Data", "DATA", "result", "Result", "items", "Items"]) {
    if (record[key] != null) return extractRows(record[key]);
  }
  return [];
}

function caseSelection(row: CaseRow): AssetCaseSelection | null {
  const rawTmc = field(row, "TMCARECID");
  const rawCif = field(row, "CIFID");
  const rawTct = field(row, "TCTRECID");
  if (rawTmc == null || rawCif == null || rawTct == null || rawTct === "") return null;
  const tmcarecid = Number(rawTmc), cifid = Number(rawCif), tctrecid = Number(rawTct);
  if (!Number.isFinite(tmcarecid) || tmcarecid <= 0 || !Number.isFinite(cifid) || cifid <= 0 ||
      !Number.isFinite(tctrecid) || tctrecid < 0) return null;
  return { tmcarecid, cifid, tctrecid };
}

const dataFields = [
  ["TMCARECID", "TMC Case ID"],
  ["TCTRECID", "TCT ID"],
  ["CIFID", "CIF ID"],
  ["CUSTOMERNAME", "Customer Name"],
  ["VB_LCALLOCATIONGROUP", "Allocation Group ID"],
  ["LCALLOCATIONGROUP_VBCODE", "Allocation Group Code"],
];

function PendingCasesTable({ endpoint, title, userId }: {
  endpoint: string;
  title: string;
  userId: string | null;
}) {
  const [rows, setRows] = useState<CaseRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    if (userId === null) return;
    if (!userId) {
      setRows([]);
      setLoading(false);
      setError("Your user ID is missing. Sign in again to load cases.");
      return;
    }
    let current = true;
    setLoading(true);
    setError("");
    axios.get(apiBase + endpoint, { params: { USERID: userId }, timeout: 20000 })
      .then((response) => {
        if (!current) return;
        if (response.data?.succeeded === false || response.data?.responsestatus === false) {
          throw new Error(response.data?.messagetext || "The API could not load cases.");
        }
        setRows(extractRows(response.data).map((row, index) => ({
          ...row,
          id: String(field(row, "TMCARECID") ?? "") + "-" + String(field(row, "TCTRECID") ?? "") + "-" + index,
        })));
      })
      .catch((err: unknown) => {
        if (!current) return;
        setRows([]);
        const detail = isAxiosError(err)
          ? err.code === "ECONNABORTED" ? "The request timed out."
            : err.response ? "HTTP " + err.response.status + "." : "Network request failed."
          : err instanceof Error ? err.message : "Please retry.";
        setError(detail);
      })
      .finally(() => { if (current) setLoading(false); });
    return () => { current = false; };
  }, [endpoint, userId, retry]);

  const columns = useMemo<ColumnDef<CaseRow>[]>(() => [
    ...dataFields.map(([key, label]) => ({
      id: key,
      accessorFn: (row: CaseRow) => field(row, key),
      header: label,
      cell: ({ getValue }: { getValue: () => unknown }) => String(getValue() ?? "—"),
    })),
    {
      id: "actions",
      header: "Details",
      cell: ({ row }) => {
        const selection = caseSelection(row.original);
        return selection ? (
          <Button size="sm" variant="outline" asChild>
            <Link href="/dashboard/Assets/CaseDetails" onClick={(event) => {
              try {
                saveAssetCaseSelection(selection);
              } catch {
                event.preventDefault();
                toast.error("Could not open the case. Browser session storage is unavailable.");
              }
            }}>Details</Link>
          </Button>
        ) : <Button size="sm" variant="outline" disabled>Details</Button>;
      },
    },
  ], []);

  return (
    <section className="space-y-3">
      {error && <div className="flex items-center gap-3">
        <p role="alert" className="text-sm text-destructive">{error}</p>
        {userId && <Button size="sm" variant="outline" onClick={() => setRetry((key) => key + 1)}>Retry</Button>}
      </div>}
      <ReusableDataTable title={title} initialData={rows} columns={columns} loading={loading} />
    </section>
  );
}

export default function AssetsPage() {
  const { user, loading: authLoading } = useAuth();
  const [userId, setUserId] = useState<string | null>(null);
  useEffect(() => {
    if (authLoading) return;
    let stored: Record<string, unknown> = {};
    try {
      stored = JSON.parse(localStorage.getItem("authData") || "{}") || {};
    } catch {
      stored = {};
    }
    setUserId(String(user?.userId ?? user?.UserId ?? user?.Userid ?? user?.USERID ??
      stored.userId ?? stored.UserId ?? stored.Userid ?? stored.USERID ?? ""));
  }, [authLoading, user]);

  return (
    <main className="space-y-5 p-4 md:p-6">
      <div>
        <h1 className="text-2xl font-semibold">Assets</h1>
        <p className="text-sm text-muted-foreground">Pending legal and repossession cases.</p>
      </div>
      <div className="space-y-6">
        <PendingCasesTable endpoint="/api/GetPendingCases/getPendingLegalCases" title="Pending Legal Cases" userId={userId} />
        <PendingCasesTable endpoint="/api/GetPendingCases/getPendingRepossessionCases" title="Pending Repossession Cases" userId={userId} />
      </div>
    </main>
  );
}
