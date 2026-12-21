"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import axios from "@/utils/axios";
import { ReusableDataTable } from "@/components/FormComponent/DataGrid";
import { EditModal } from "@/components/ui/editmodal";
import { resolveAssetIds, useAssetCaseScope, useAssetScopedFields } from "@/app/dashboard/Assets/AssetCaseScope";
import { Button } from "@/components/ui/button";
import type { AnyFieldConfig } from "@/types/field.types";
import { vbValue, type Option } from "@/utils/dropDownApis";
import { getAssetAuditFields } from "@/app/dashboard/Assets/audit";
import { filterAssetWorkflowRecords, readAssetWorkflowContext, type AssetWorkflowContext } from "@/app/dashboard/Assets/workflowContext";
import { toast } from "sonner";

type RecoveryCaseRow = {
  id: number;
  TARCRECID?: number;
  tmcarecid: number | null;
  cifid: number;
  loanid: number | null;
  vB_RECOVERYCASETYPE: number | null;
  vB_RECOVERYCASECLASSIFICATION: number | null;
  creationdate: string | null;
  isapproved: boolean | null;
  approvedby: string | null;
  approveddate: string | null;
};

type RecoveryCaseForm = Omit<RecoveryCaseRow, "id" | "TARCRECID">;

type ApiRecoveryCase = Partial<RecoveryCaseForm> & {
  TARCRECID?: number | string;
  TMCARECID?: number | string;
  [key: string]: unknown;
};

const apiBase = "https://demo.finnovator.com.sa:8015";
const apiRoot = `${apiBase}/api/Assets`;

function extractRows(responseData: unknown): ApiRecoveryCase[] {
  if (!responseData) return [];
  if (Array.isArray(responseData)) return responseData.filter(Boolean) as ApiRecoveryCase[];
  if (typeof responseData !== "object") return [];

  const data = responseData as Record<string, unknown>;
  for (const key of ["data", "DATA", "result", "Result", "items", "Items"]) {
    const nested = data[key];
    if (Array.isArray(nested)) return nested.filter(Boolean) as ApiRecoveryCase[];
  }
  return [data as ApiRecoveryCase];
}

function asNullableNumber(value: unknown): number | null {
  if (value === "" || value === null || value === undefined) return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function asDateInput(value: string | null | undefined): string {
  if (!value) return "";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : date.toISOString().slice(0, 10);
}

function asDateTime(value: unknown): string | null {
  if (value === "" || value === null || value === undefined) return null;
  const date = new Date(String(value));
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function mapRow(item: ApiRecoveryCase, index: number): RecoveryCaseRow {
  const rawId = item.TARCRECID ?? item.tarcrecid;
  const recordId = Number(rawId);
  return {
    id: Number.isFinite(recordId) && recordId !== 0 ? recordId : index + 1,
    TARCRECID: Number.isFinite(recordId) && recordId !== 0 ? recordId : undefined,
    tmcarecid: asNullableNumber(item.tmcarecid ?? item.TMCARECID),
    cifid: Number(item.cifid ?? item.CIFID ?? 0),
    loanid: asNullableNumber(item.loanid ?? item.LOANID),
    vB_RECOVERYCASETYPE: asNullableNumber(item.vB_RECOVERYCASETYPE ?? item.VB_RECOVERYCASETYPE),
    vB_RECOVERYCASECLASSIFICATION: asNullableNumber(item.vB_RECOVERYCASECLASSIFICATION ?? item.VB_RECOVERYCASECLASSIFICATION),
    creationdate: (item.creationdate ?? item.CREATIONDATE ?? null) as string | null,
    isapproved: (item.isapproved ?? item.ISAPPROVED ?? null) as boolean | null,
    approvedby: (item.approvedby ?? item.APPROVEDBY ?? null) as string | null,
    approveddate: (item.approveddate ?? item.APPROVEDDATE ?? null) as string | null,
  };
}

export default function AssetsPage() {
  const [records, setRecords] = useState<RecoveryCaseRow[]>([]);
  const scope = useAssetCaseScope();
  const [storedWorkflowContext, setWorkflowContext] = useState<AssetWorkflowContext>({});
  const workflowContext = scope ?? storedWorkflowContext;
  const [selectedRecord, setSelectedRecord] = useState<RecoveryCaseRow | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [recoveryCaseTypes, setRecoveryCaseTypes] = useState<Option[]>([]);
  const [recoveryCaseClassifications, setRecoveryCaseClassifications] = useState<Option[]>([]);

  const visibleRecords = useMemo(
    () => scope
      ? records.filter((record) => record.tmcarecid === scope.tmcarecid && record.cifid === scope.cifid &&
          (!scope.tarcrecid || record.TARCRECID === scope.tarcrecid))
      : filterAssetWorkflowRecords(records, workflowContext),
    [records, workflowContext, scope],
  );
  const addDefaults = useMemo(() => ({
    tmcarecid: scope?.tmcarecid ?? "",
    cifid: scope?.cifid ?? "",
    loanid: scope?.loanid ?? "",
  }), [scope]);

  useEffect(() => {
    setWorkflowContext(readAssetWorkflowContext());
  }, []);

  useEffect(() => {
    let mounted = true;

    Promise.all([
      vbValue("vB_RECOVERYCASETYPE"),
      vbValue("vB_RECOVERYCASECLASSIFICATION"),
    ]).then(([types, classifications]) => {
      if (!mounted) return;
      setRecoveryCaseTypes(types);
      setRecoveryCaseClassifications(classifications);
    });

    return () => {
      mounted = false;
    };
  }, []);

  const fetchRecords = useCallback(async () => {
    setLoading(true);
    try {
      const response = await axios.get(`${apiRoot}/get-AssetRecoveryCase`);
      setRecords(extractRows(response.data).map(mapRow));
    } catch (error) {
      console.error("Failed to fetch recovery cases", error);
      setRecords([]);
      toast.error("Could not load recovery cases");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchRecords();
  }, [fetchRecords]);

  const fields = useMemo<AnyFieldConfig[]>(
    () => [
      {
        type: "section",
        title: "Recovery Case",
        fields: [
          { name: "tmcarecid", label: "TMC Recovery Case ID", type: "number" },
          { name: "cifid", label: "CIF ID", type: "number", required: true },
          { name: "loanid", label: "Loan ID", type: "number" },
          {
            name: "vB_RECOVERYCASETYPE",
            label: "Recovery Case Type",
            type: "select",
            options: recoveryCaseTypes,
          },
          {
            name: "vB_RECOVERYCASECLASSIFICATION",
            label: "Case Classification",
            type: "select",
            options: recoveryCaseClassifications,
          },
          { name: "creationdate", label: "Creation Date", type: "date" },
          { name: "isapproved", label: "Approved", type: "switch" },
        ],
      },
    ],
    [recoveryCaseTypes, recoveryCaseClassifications],
  );

  const columns = useMemo<ColumnDef<RecoveryCaseRow>[]>(
    () => [
      { id: "actions", header: "Actions" },
      { accessorKey: "TARCRECID", header: "Recovery Case ID" },
      { accessorKey: "cifid", header: "CIF ID" },
      {
        accessorKey: "vB_RECOVERYCASETYPE",
        header: "Case Type",
        cell: ({ getValue }) => recoveryCaseTypes.find((option) => String(option.value) === String(getValue()))?.label ?? String(getValue() ?? ""),
      },
      {
        accessorKey: "vB_RECOVERYCASECLASSIFICATION",
        header: "Classification",
        cell: ({ getValue }) => recoveryCaseClassifications.find((option) => String(option.value) === String(getValue()))?.label ?? String(getValue() ?? ""),
      },
      { accessorKey: "isapproved", header: "Approved" },
    ],
    [recoveryCaseTypes, recoveryCaseClassifications],
  );

  const openAddModal = () => {
    setSelectedRecord(null);
    setModalOpen(true);
  };

  const scopedFields = useAssetScopedFields(fields, Boolean(scope));

  const handleSubmit = async (data: RecoveryCaseForm) => {
    setSaving(true);
    let ids: Awaited<ReturnType<typeof resolveAssetIds>>;
    try {
      ids = await resolveAssetIds(scope, workflowContext, selectedRecord, data, true);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not resolve case identifiers.");
      setSaving(false);
      return;
    }
    const audit = getAssetAuditFields();
    const approved = data.isapproved === true;
    if (approved && !audit.updateby) {
      toast.error("Could not find the logged-in user ID.");
      setSaving(false);
      return;
    }
    const preserveApproval = approved && selectedRecord?.isapproved === true &&
      Boolean(selectedRecord.approvedby && selectedRecord.approveddate);
    const payload = {
      ...(selectedRecord?.TARCRECID ? { tarcrecid: selectedRecord.TARCRECID } : {}),
      tmcarecid: ids.tmcarecid ?? null,
      cifid: ids.cifid,
      loanid: asNullableNumber(data.loanid),
      vB_RECOVERYCASETYPE: asNullableNumber(data.vB_RECOVERYCASETYPE),
      vB_RECOVERYCASECLASSIFICATION: asNullableNumber(data.vB_RECOVERYCASECLASSIFICATION),
      creationdate: asDateTime(data.creationdate),
      isapproved: data.isapproved === null || data.isapproved === undefined ? null : Boolean(data.isapproved),
      approvedby: approved ? (preserveApproval ? selectedRecord?.approvedby : audit.updateby) : null,
      approveddate: approved ? (preserveApproval ? selectedRecord?.approveddate : audit.updatedate) : null,
      ...audit,
    };

    try {
      if (selectedRecord) {
        await axios.put(`${apiRoot}/update-AssetRecoveryCase`, payload);
        toast.success("Recovery case updated");
      } else {
        await axios.post(`${apiRoot}/add-AssetRecoveryCase`, payload);
        toast.success("Recovery case added");
      }
      setModalOpen(false);
      setSelectedRecord(null);
      await fetchRecords();
      scope?.onSaved();
    } catch (error) {
      console.error("Failed to save recovery case", error);
      toast.error("Could not save recovery case");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (row: RecoveryCaseRow) => {
    const recordId = row.TARCRECID;
    if (!recordId) {
      toast.error("Recovery case ID is missing");
      return;
    }
    try {
      await axios.delete(`${apiRoot}/delete-AssetRecoveryCase`, {
        params: { TARCRECID: recordId },
      });
      toast.success("Recovery case deleted");
      await fetchRecords();
      scope?.onSaved();
    } catch (error) {
      console.error("Failed to delete recovery case", error);
      toast.error("Could not delete recovery case");
    }
  };

  const editRecord = (row: RecoveryCaseRow) => {
    setSelectedRecord({
      ...row,
      creationdate: asDateInput(row.creationdate),
    });
    setModalOpen(true);
  };


  return (
    <main className="space-y-5 p-6">
      <header>
        <h1 className="text-3xl font-bold">Assets</h1>
        <p className="mt-1 text-sm text-muted-foreground">Recovery case management</p>
      </header>

      <ReusableDataTable<RecoveryCaseRow>
        title="Recovery Cases"
        initialData={visibleRecords}
        columns={columns}
        showUnmappedFields
        loading={loading || saving}
        onUpdate={editRecord}
        onDelete={handleDelete}
        keyMappings={{
          TARCRECID: "Recovery Case ID",
          tmcarecid: "TMC Recovery Case ID",
          cifid: "CIF ID",
          loanid: "Loan ID",
          vB_RECOVERYCASETYPE: "Case Type",
          vB_RECOVERYCASECLASSIFICATION: "Classification",
          creationdate: "Creation Date",
          isapproved: "Approved",
          approvedby: "Approved By",
          approveddate: "Approval Date",
        }}
        headerActions={(
          <div className="flex gap-2">
            <Button onClick={openAddModal}>Add Recovery Case</Button>
          </div>
        )}
        pageSizeOptions={[5, 10, 20]}
      />

      <EditModal
        isOpen={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setSelectedRecord(null);
        }}
        data={selectedRecord ?? addDefaults}
        fields={scopedFields}
        title={selectedRecord ? "Edit Recovery Case" : "Add Recovery Case"}
        onSubmit={handleSubmit}
      />
    </main>
  );
}
