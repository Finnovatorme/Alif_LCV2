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

type RecoveryCompanyForm = {
  tarcrecid: number;
  cifid: number;
  loanid: number | null;
  assetid: number | null;
  vB_ASSETRECOVERYCOMPANY: number | null;
  assigndate: string | null;
  recoverydescription: string | null;
  submitby: string | null;
  updateby: string | null;
  updatedate: string | null;
};

type RecoveryCompanyRow = RecoveryCompanyForm & {
  id: number;
  TARECCRECID?: number;
  tareccrecid?: number | null;
};

type ApiRecoveryCompany = Partial<RecoveryCompanyRow> & {
  TARECCRECID?: number | string;
  [key: string]: unknown;
};

const apiRoot = "https://demo.finnovator.com.sa:8015/api/Assets";

function extractRows(responseData: unknown): ApiRecoveryCompany[] {
  if (!responseData) return [];
  if (Array.isArray(responseData)) return responseData.filter(Boolean) as ApiRecoveryCompany[];
  if (typeof responseData !== "object") return [];

  const data = responseData as Record<string, unknown>;
  for (const key of ["data", "DATA", "result", "Result", "items", "Items"]) {
    const nested = data[key];
    if (Array.isArray(nested)) return nested.filter(Boolean) as ApiRecoveryCompany[];
  }
  return [data as ApiRecoveryCompany];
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

function mapRow(item: ApiRecoveryCompany, index: number): RecoveryCompanyRow {
  const rawId = item.TARECCRECID ?? item.tareccrecid;
  const recordId = Number(rawId);
  return {
    id: Number.isFinite(recordId) && recordId !== 0 ? recordId : index + 1,
    TARECCRECID: Number.isFinite(recordId) && recordId !== 0 ? recordId : undefined,
    tareccrecid: nullableNumber(item.tareccrecid ?? item.TARECCRECID),
    tarcrecid: Number(item.tarcrecid ?? item.TARCRECID ?? 0),
    cifid: Number(item.cifid ?? item.CIFID ?? 0),
    loanid: nullableNumber(item.loanid ?? item.LOANID),
    assetid: nullableNumber(item.assetid ?? item.ASSETID),
    vB_ASSETRECOVERYCOMPANY: nullableNumber(item.vB_ASSETRECOVERYCOMPANY ?? item.VB_ASSETRECOVERYCOMPANY),
    assigndate: (item.assigndate ?? item.ASSIGNDATE ?? null) as string | null,
    recoverydescription: (item.recoverydescription ?? item.RECOVERYDESCRIPTION ?? null) as string | null,
    submitby: (item.submitby ?? item.SUBMITBY ?? null) as string | null,
    updateby: (item.updateby ?? item.UPDATEBY ?? null) as string | null,
    updatedate: (item.updatedate ?? item.UPDATEDATE ?? null) as string | null,
  };
}

export default function RecoveryCompanyPage() {
  const [records, setRecords] = useState<RecoveryCompanyRow[]>([]);
  const scope = useAssetCaseScope();
  const [storedWorkflowContext, setWorkflowContext] = useState<AssetWorkflowContext>({});
  const workflowContext = scope ?? storedWorkflowContext;
  const [selectedRecord, setSelectedRecord] = useState<RecoveryCompanyRow | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [companyOptions, setCompanyOptions] = useState<Option[]>([]);

  useEffect(() => {
    setWorkflowContext(readAssetWorkflowContext());
  }, []);

  const visibleRecords = useMemo(
    () => filterAssetWorkflowRecords(records, workflowContext),
    [records, workflowContext],
  );
  const addDefaults = useMemo(() => ({
    tarcrecid: workflowContext.tarcrecid ?? "",
    cifid: workflowContext.cifid ?? "",
    loanid: workflowContext.loanid ?? "",
    assetid: workflowContext.assetid ?? "",
  }), [workflowContext]);

  useEffect(() => {
    let mounted = true;
    vbValue("vB_ASSETRECOVERYCOMPANY").then((options) => {
      if (mounted) setCompanyOptions(options);
    });
    return () => {
      mounted = false;
    };
  }, []);

  const fetchRecords = useCallback(async () => {
    setLoading(true);
    try {
      const response = await axios.get(`${apiRoot}/get-AssetRecoveryCompany`);
      setRecords(extractRows(response.data).map(mapRow));
    } catch (error) {
      console.error("Failed to fetch recovery companies", error);
      setRecords([]);
      toast.error("Could not load recovery companies");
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
          { name: "tarcrecid", label: "Recovery Case ID", type: "number", required: true },
          { name: "cifid", label: "CIF ID", type: "number", required: true },
          { name: "loanid", label: "Loan ID", type: "number" },
          { name: "assetid", label: "Asset ID", type: "number" },
        ],
      },
      {
        type: "section",
        title: "Recovery Company Assignment",
        fields: [
          {
            name: "vB_ASSETRECOVERYCOMPANY",
            label: "Asset Recovery Company",
            type: "select",
            options: companyOptions,
            required: true,
          },
          { name: "assigndate", label: "Assignment Date", type: "date" },
          { name: "recoverydescription", label: "Recovery Description", type: "textarea" },
          { name: "submitby", label: "Submitted By", type: "input" },
        ],
      },
    ],
    [companyOptions],
  );

  const columns = useMemo<ColumnDef<RecoveryCompanyRow>[]>(
    () => [
      { id: "actions", header: "Actions" },
      { accessorKey: "TARECCRECID", header: "Record ID" },
      { accessorKey: "tarcrecid", header: "Recovery Case ID" },
      { accessorKey: "cifid", header: "CIF ID" },
      {
        accessorKey: "vB_ASSETRECOVERYCOMPANY",
        header: "Recovery Company",
        cell: ({ getValue }) => companyOptions.find((option) => String(option.value) === String(getValue()))?.label ?? String(getValue() ?? ""),
      },
      { accessorKey: "assigndate", header: "Assignment Date" },
    ],
    [companyOptions],
  );

  const scopedFields = useAssetScopedFields(fields, Boolean(scope));

  const handleSubmit = async (data: RecoveryCompanyForm) => {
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
      ...(selectedRecord ? { tareccrecid: selectedRecord.TARECCRECID ?? selectedRecord.tareccrecid } : {}),
      tarcrecid: ids.tarcrecid!,
      cifid: ids.cifid,
      loanid: nullableNumber(data.loanid),
      assetid: nullableNumber(data.assetid),
      vB_ASSETRECOVERYCOMPANY: nullableNumber(data.vB_ASSETRECOVERYCOMPANY),
      assigndate: dateTimeValue(data.assigndate),
      recoverydescription: data.recoverydescription || null,
      submitby: data.submitby || null,
      ...getAssetAuditFields(),
    };

    try {
      if (selectedRecord) {
        await axios.put(`${apiRoot}/update-AssetRecoveryCompany`, payload);
        toast.success("Recovery company updated");
      } else {
        await axios.post(`${apiRoot}/add-AssetRecoveryCompany`, payload);
        toast.success("Recovery company added");
      }
      setModalOpen(false);
      setSelectedRecord(null);
      await fetchRecords();
      scope?.onSaved();
    } catch (error) {
      console.error("Failed to save recovery company", error);
      toast.error("Could not save recovery company");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (row: RecoveryCompanyRow) => {
    const recordId = row.TARECCRECID ?? row.tareccrecid;
    if (!recordId) {
      toast.error("Recovery company record ID is missing");
      return;
    }
    try {
      await axios.delete(`${apiRoot}/delete-AssetRecoveryCompany`, {
        params: { TARECCRECID: recordId },
      });
      toast.success("Recovery company deleted");
      await fetchRecords();
      scope?.onSaved();
    } catch (error) {
      console.error("Failed to delete recovery company", error);
      toast.error("Could not delete recovery company");
    }
  };

  const editRecord = (row: RecoveryCompanyRow) => {
    if (!row.TARECCRECID && !row.tareccrecid) {
      toast.error("Recovery company record ID is missing");
      return;
    }
    setSelectedRecord({
      ...row,
      assigndate: dateInput(row.assigndate),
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
        <h1 className="text-3xl font-bold">Asset Recovery Company</h1>
        <p className="mt-1 text-sm text-muted-foreground">Manage recovery company assignments</p>
      </header>

      <ReusableDataTable<RecoveryCompanyRow>
        title="Recovery Companies"
        initialData={visibleRecords}
        columns={columns}
        showUnmappedFields
        loading={loading || saving}
        onUpdate={editRecord}
        onDelete={handleDelete}
        keyMappings={{
          TARECCRECID: "Record ID",
          tarcrecid: "Recovery Case ID",
          cifid: "CIF ID",
          loanid: "Loan ID",
          assetid: "Asset ID",
          vB_ASSETRECOVERYCOMPANY: "Recovery Company",
          assigndate: "Assignment Date",
          recoverydescription: "Recovery Description",
          submitby: "Submitted By",
          updateby: "Updated By",
          updatedate: "Updated Date",
        }}
        headerActions={(
          <div className="flex gap-2">
            <Button onClick={openAddModal}>Add Recovery Company</Button>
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
        title={selectedRecord ? "Edit Recovery Company" : "Add Recovery Company"}
        onSubmit={handleSubmit}
      />
    </main>
  );
}
