"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import axios from "@/utils/axios";
import { ReusableDataTable } from "@/components/FormComponent/DataGrid";
import { EditModal } from "@/components/ui/editmodal";
import { resolveAssetIds, useAssetCaseScope, useAssetScopedFields } from "@/app/dashboard/Assets/AssetCaseScope";
import { Button } from "@/components/ui/button";
import type { AnyFieldConfig } from "@/types/field.types";
import { toast } from "sonner";
import { getAssetAuditFields } from "@/app/dashboard/Assets/audit";
import { filterAssetWorkflowRecords, readAssetWorkflowContext, type AssetWorkflowContext } from "@/app/dashboard/Assets/workflowContext";

type RecoveryDetailsForm = {
  tareccrecid: number;
  tarcrecid: number;
  cifid: number;
  loanid: number | null;
  assetid: number | null;
  recoverydate: string | null;
  recoverydescription: string | null;
  recoverylocation: string | null;
  recoveryreportcreated: boolean | null;
  assetspictaken: boolean | null;
  submitby: string | null;
  updateby: string | null;
  updatedate: string | null;
};

type RecoveryDetailsRow = RecoveryDetailsForm & {
  id: number;
  TARECDRECID?: number;
  tarecdrecid?: number | null;
};

type ApiRecoveryDetails = Partial<RecoveryDetailsRow> & {
  TARECDRECID?: number | string;
  [key: string]: unknown;
};

const apiRoot = "https://demo.finnovator.com.sa:8015/api/Assets";

function extractRows(responseData: unknown): ApiRecoveryDetails[] {
  if (!responseData) return [];
  if (Array.isArray(responseData)) return responseData.filter(Boolean) as ApiRecoveryDetails[];
  if (typeof responseData !== "object") return [];

  const data = responseData as Record<string, unknown>;
  for (const key of ["data", "DATA", "result", "Result", "items", "Items"]) {
    const nested = data[key];
    if (Array.isArray(nested)) return nested.filter(Boolean) as ApiRecoveryDetails[];
  }
  return [data as ApiRecoveryDetails];
}

function nullableNumber(value: unknown): number | null {
  if (value === "" || value === null || value === undefined) return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function dateInput(value: string | null | undefined): string {
  if (!value) return "";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : date.toISOString().slice(0, 10);
}

function dateTimeValue(value: unknown): string | null {
  if (value === "" || value === null || value === undefined) return null;
  const date = new Date(String(value));
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function mapRow(item: ApiRecoveryDetails, index: number): RecoveryDetailsRow {
  const rawId = item.TARECDRECID ?? item.tarecdrecid;
  const recordId = Number(rawId);
  return {
    id: Number.isFinite(recordId) && recordId !== 0 ? recordId : index + 1,
    TARECDRECID: Number.isFinite(recordId) && recordId !== 0 ? recordId : undefined,
    tarecdrecid: nullableNumber(item.tarecdrecid ?? item.TARECDRECID),
    tareccrecid: Number(item.tareccrecid ?? item.TARECCRECID ?? 0),
    tarcrecid: Number(item.tarcrecid ?? item.TARCRECID ?? 0),
    cifid: Number(item.cifid ?? item.CIFID ?? 0),
    loanid: nullableNumber(item.loanid ?? item.LOANID),
    assetid: nullableNumber(item.assetid ?? item.ASSETID),
    recoverydate: (item.recoverydate ?? item.RECOVERYDATE ?? null) as string | null,
    recoverydescription: (item.recoverydescription ?? item.RECOVERYDESCRIPTION ?? null) as string | null,
    recoverylocation: (item.recoverylocation ?? item.RECOVERYLOCATION ?? null) as string | null,
    recoveryreportcreated: (item.recoveryreportcreated ?? item.RECOVERYREPORTCREATED ?? null) as boolean | null,
    assetspictaken: (item.assetspictaken ?? item["ASSETSPiCTAKEN".toUpperCase()] ?? null) as boolean | null,
    submitby: (item.submitby ?? item.SUBMITBY ?? null) as string | null,
    updateby: (item.updateby ?? item.UPDATEBY ?? null) as string | null,
    updatedate: (item.updatedate ?? item.UPDATEDATE ?? null) as string | null,
  };
}

export default function RecoveryDetailsPage() {
  const [records, setRecords] = useState<RecoveryDetailsRow[]>([]);
  const scope = useAssetCaseScope();
  const [storedWorkflowContext, setWorkflowContext] = useState<AssetWorkflowContext>({});
  const workflowContext = scope ?? storedWorkflowContext;
  const [selectedRecord, setSelectedRecord] = useState<RecoveryDetailsRow | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setWorkflowContext(readAssetWorkflowContext());
  }, []);

  const visibleRecords = useMemo(
    () => filterAssetWorkflowRecords(records, workflowContext),
    [records, workflowContext],
  );
  const addDefaults = useMemo(() => ({
    tareccrecid: workflowContext.tareccrecid ?? "",
    tarcrecid: workflowContext.tarcrecid ?? "",
    cifid: workflowContext.cifid ?? "",
    loanid: workflowContext.loanid ?? "",
    assetid: workflowContext.assetid ?? "",
  }), [workflowContext]);

  const fetchRecords = useCallback(async () => {
    setLoading(true);
    try {
      const response = await axios.get(`${apiRoot}/get-AssetRecoveryDetails`);
      setRecords(extractRows(response.data).map(mapRow));
    } catch (error) {
      console.error("Failed to fetch recovery details", error);
      setRecords([]);
      toast.error("Could not load recovery details");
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
          { name: "tareccrecid", label: "Recovery Company Record ID", type: "number", required: true },
          { name: "tarcrecid", label: "Recovery Case ID", type: "number", required: true },
          { name: "cifid", label: "CIF ID", type: "number", required: true },
          { name: "loanid", label: "Loan ID", type: "number" },
          { name: "assetid", label: "Asset ID", type: "number" },
        ],
      },
      {
        type: "section",
        title: "Recovery Details",
        fields: [
          { name: "recoverydate", label: "Recovery Date", type: "date" },
          { name: "recoverydescription", label: "Recovery Description", type: "textarea" },
          { name: "recoverylocation", label: "Recovery Location", type: "input" },
          { name: "recoveryreportcreated", label: "Recovery Report Created", type: "switch" },
          { name: "assetspictaken", label: "Asset Pictures Taken", type: "switch" },
        ],
      },
    ],
    [],
  );

  const columns = useMemo<ColumnDef<RecoveryDetailsRow>[]>(
    () => [
      { id: "actions", header: "Actions" },
      { accessorKey: "TARECDRECID", header: "Record ID" },
      { accessorKey: "tareccrecid", header: "Recovery Company Record ID" },
      { accessorKey: "tarcrecid", header: "Recovery Case ID" },
      { accessorKey: "cifid", header: "CIF ID" },
      { accessorKey: "recoverydate", header: "Recovery Date" },
      { accessorKey: "recoverylocation", header: "Recovery Location" },
      { accessorKey: "recoveryreportcreated", header: "Report Created" },
      { accessorKey: "assetspictaken", header: "Asset Pictures Taken" },
    ],
    [],
  );

  const scopedFields = useAssetScopedFields(fields, Boolean(scope));

  const handleSubmit = async (data: RecoveryDetailsForm) => {
    setSaving(true);
    let ids: Awaited<ReturnType<typeof resolveAssetIds>>;
    try {
      ids = await resolveAssetIds(scope, workflowContext, selectedRecord, data);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not resolve case identifiers.");
      setSaving(false);
      return;
    }
    const payload = {
      ...(selectedRecord ? { tarecdrecid: selectedRecord.TARECDRECID ?? selectedRecord.tarecdrecid } : {}),
      tareccrecid: Number(data.tareccrecid),
      tarcrecid: ids.tarcrecid!,
      cifid: ids.cifid,
      loanid: nullableNumber(data.loanid),
      assetid: nullableNumber(data.assetid),
      recoverydate: dateTimeValue(data.recoverydate),
      recoverydescription: data.recoverydescription || null,
      recoverylocation: data.recoverylocation || null,
      recoveryreportcreated: data.recoveryreportcreated === null || data.recoveryreportcreated === undefined ? null : Boolean(data.recoveryreportcreated),
      assetspictaken: data.assetspictaken === null || data.assetspictaken === undefined ? null : Boolean(data.assetspictaken),
      submitby: data.submitby || null,
      ...getAssetAuditFields(),
    };

    try {
      if (selectedRecord) {
        await axios.put(`${apiRoot}/update-AssetRecoveryDetails`, payload);
        toast.success("Recovery details updated");
      } else {
        await axios.post(`${apiRoot}/add-AssetRecoveryDetails`, payload);
        toast.success("Recovery details added");
      }
      setModalOpen(false);
      setSelectedRecord(null);
      await fetchRecords();
      scope?.onSaved();
    } catch (error) {
      console.error("Failed to save recovery details", error);
      toast.error("Could not save recovery details");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (row: RecoveryDetailsRow) => {
    const recordId = row.TARECDRECID ?? row.tarecdrecid;
    if (!recordId) {
      toast.error("Recovery details record ID is missing");
      return;
    }
    try {
      await axios.delete(`${apiRoot}/delete-AssetRecoveryDetails`, {
        params: { TARECDRECID: recordId },
      });
      toast.success("Recovery details deleted");
      await fetchRecords();
      scope?.onSaved();
    } catch (error) {
      console.error("Failed to delete recovery details", error);
      toast.error("Could not delete recovery details");
    }
  };

  const editRecord = (row: RecoveryDetailsRow) => {
    if (!row.TARECDRECID && !row.tarecdrecid) {
      toast.error("Recovery details record ID is missing");
      return;
    }
    setSelectedRecord({
      ...row,
      recoverydate: dateInput(row.recoverydate),
      updatedate: dateInput(row.updatedate),
    });
    setModalOpen(true);
  };

  const openAddModal = () => {
    setSelectedRecord(null);
    setModalOpen(true);
  };


  return (
    <main className="space-y-5 p-6">
      <header>
        <h1 className="text-3xl font-bold">Asset Recovery Details</h1>
        <p className="mt-1 text-sm text-muted-foreground">Manage recovery activity and reports</p>
      </header>

      <ReusableDataTable<RecoveryDetailsRow>
        title="Recovery Details"
        initialData={visibleRecords}
        columns={columns}
        showUnmappedFields
        loading={loading || saving}
        onUpdate={editRecord}
        onDelete={handleDelete}
        keyMappings={{
          TARECDRECID: "Record ID",
          tareccrecid: "Recovery Company Record ID",
          tarcrecid: "Recovery Case ID",
          cifid: "CIF ID",
          loanid: "Loan ID",
          assetid: "Asset ID",
          recoverydate: "Recovery Date",
          recoverydescription: "Recovery Description",
          recoverylocation: "Recovery Location",
          recoveryreportcreated: "Recovery Report Created",
          assetspictaken: "Asset Pictures Taken",
          submitby: "Submitted By",
          updateby: "Updated By",
          updatedate: "Updated Date",
        }}
        headerActions={(
          <div className="flex gap-2">
            <Button onClick={openAddModal}>Add Recovery Details</Button>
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
        title={selectedRecord ? "Edit Recovery Details" : "Add Recovery Details"}
        onSubmit={handleSubmit}
      />
    </main>
  );
}
