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
import { toast } from "sonner";
import { getAssetAuditFields } from "@/app/dashboard/Assets/audit";
import { filterAssetWorkflowRecords, readAssetWorkflowContext, type AssetWorkflowContext } from "@/app/dashboard/Assets/workflowContext";

type RepossessedDetailsForm = {
  tarcrecid: number;
  cifid: number;
  loanid: number | null;
  assetid: number | null;
  vB_ASSETLOGISTICCOMPANY: number | null;
  reposessiondate: string | null;
  reposessiondescription: string | null;
  vB_ASSETSTOCKYARD: number | null;
  submitby: string | null;
  updateby: string | null;
  updatedate: string | null;
};

type RepossessedDetailsRow = RepossessedDetailsForm & {
  id: number;
  TAREPDRECID?: number;
  tarepdrecid?: number | null;
};

type ApiRepossessedDetails = Partial<RepossessedDetailsRow> & {
  TAREPDRECID?: number | string;
  [key: string]: unknown;
};

const apiRoot = "https://demo.finnovator.com.sa:8015/api/Assets";

function extractRows(responseData: unknown): ApiRepossessedDetails[] {
  if (!responseData) return [];
  if (Array.isArray(responseData)) return responseData.filter(Boolean) as ApiRepossessedDetails[];
  if (typeof responseData !== "object") return [];

  const data = responseData as Record<string, unknown>;
  for (const key of ["data", "DATA", "result", "Result", "items", "Items"]) {
    const nested = data[key];
    if (Array.isArray(nested)) return nested.filter(Boolean) as ApiRepossessedDetails[];
  }
  return [data as ApiRepossessedDetails];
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

function mapRow(item: ApiRepossessedDetails, index: number): RepossessedDetailsRow {
  const rawId = item.TAREPDRECID ?? item.tarepdrecid;
  const recordId = Number(rawId);
  return {
    id: Number.isFinite(recordId) && recordId !== 0 ? recordId : index + 1,
    TAREPDRECID: Number.isFinite(recordId) && recordId !== 0 ? recordId : undefined,
    tarepdrecid: nullableNumber(item.tarepdrecid ?? item.TAREPDRECID),
    tarcrecid: Number(item.tarcrecid ?? item.TARCRECID ?? 0),
    cifid: Number(item.cifid ?? item.CIFID ?? 0),
    loanid: nullableNumber(item.loanid ?? item.LOANID),
    assetid: nullableNumber(item.assetid ?? item.ASSETID),
    vB_ASSETLOGISTICCOMPANY: nullableNumber(item.vB_ASSETLOGISTICCOMPANY ?? item.VB_ASSETLOGISTICCOMPANY),
    reposessiondate: (item.reposessiondate ?? item.REPOSESSIONDATE ?? null) as string | null,
    reposessiondescription: (item.reposessiondescription ?? item.REPOSESSIONDESCRIPTION ?? null) as string | null,
    vB_ASSETSTOCKYARD: nullableNumber(item.vB_ASSETSTOCKYARD ?? item.VB_ASSETSTOCKYARD),
    submitby: (item.submitby ?? item.SUBMITBY ?? null) as string | null,
    updateby: (item.updateby ?? item.UPDATEBY ?? null) as string | null,
    updatedate: (item.updatedate ?? item.UPDATEDATE ?? null) as string | null,
  };
}

export default function RepossessedDetailsPage() {
  const [records, setRecords] = useState<RepossessedDetailsRow[]>([]);
  const scope = useAssetCaseScope();
  const [storedWorkflowContext, setWorkflowContext] = useState<AssetWorkflowContext>({});
  const workflowContext = scope ?? storedWorkflowContext;
  const [selectedRecord, setSelectedRecord] = useState<RepossessedDetailsRow | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [logisticCompanyOptions, setLogisticCompanyOptions] = useState<Option[]>([]);
  const [stockyardOptions, setStockyardOptions] = useState<Option[]>([]);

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
    Promise.all([
      vbValue("vB_ASSETLOGISTICCOMPANY"),
      vbValue("vB_ASSETSTOCKYARD"),
    ]).then(([companies, stockyards]) => {
      if (!mounted) return;
      setLogisticCompanyOptions(companies);
      setStockyardOptions(stockyards);
    });
    return () => {
      mounted = false;
    };
  }, []);

  const fetchRecords = useCallback(async () => {
    setLoading(true);
    try {
      const response = await axios.get(`${apiRoot}/get-AssetRepossessedDetails`);
      setRecords(extractRows(response.data).map(mapRow));
    } catch (error) {
      console.error("Failed to fetch repossessed asset details", error);
      setRecords([]);
      toast.error("Could not load repossessed asset details");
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
        title: "Asset and Case",
        fields: [
          { name: "tarcrecid", label: "Recovery Case ID", type: "number", required: true },
          { name: "cifid", label: "CIF ID", type: "number", required: true },
          { name: "loanid", label: "Loan ID", type: "number" },
          { name: "assetid", label: "Asset ID", type: "number" },
        ],
      },
      {
        type: "section",
        title: "Repossession Details",
        fields: [
          { name: "vB_ASSETLOGISTICCOMPANY", label: "Asset Logistic Company", type: "select", options: logisticCompanyOptions },
          { name: "reposessiondate", label: "Repossession Date", type: "date" },
          { name: "reposessiondescription", label: "Repossession Description", type: "textarea" },
          { name: "vB_ASSETSTOCKYARD", label: "Asset Stockyard", type: "select", options: stockyardOptions },
        ],
      },
    ],
    [logisticCompanyOptions, stockyardOptions],
  );

  const columns = useMemo<ColumnDef<RepossessedDetailsRow>[]>(
    () => [
      { id: "actions", header: "Actions" },
      { accessorKey: "TAREPDRECID", header: "Record ID" },
      { accessorKey: "tarcrecid", header: "Recovery Case ID" },
      { accessorKey: "cifid", header: "CIF ID" },
      {
        accessorKey: "vB_ASSETLOGISTICCOMPANY",
        header: "Logistic Company",
        cell: ({ getValue }) => logisticCompanyOptions.find((option) => String(option.value) === String(getValue()))?.label ?? String(getValue() ?? ""),
      },
      { accessorKey: "reposessiondate", header: "Repossession Date" },
      {
        accessorKey: "vB_ASSETSTOCKYARD",
        header: "Stockyard",
        cell: ({ getValue }) => stockyardOptions.find((option) => String(option.value) === String(getValue()))?.label ?? String(getValue() ?? ""),
      },
    ],
    [logisticCompanyOptions, stockyardOptions],
  );

  const scopedFields = useAssetScopedFields(fields, Boolean(scope));

  const handleSubmit = async (data: RepossessedDetailsForm) => {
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
      ...(selectedRecord ? { tarepdrecid: selectedRecord.TAREPDRECID ?? selectedRecord.tarepdrecid } : {}),
      tarcrecid: ids.tarcrecid!,
      cifid: ids.cifid,
      loanid: nullableNumber(data.loanid),
      assetid: nullableNumber(data.assetid),
      vB_ASSETLOGISTICCOMPANY: nullableNumber(data.vB_ASSETLOGISTICCOMPANY),
      reposessiondate: dateTimeValue(data.reposessiondate),
      reposessiondescription: data.reposessiondescription || null,
      vB_ASSETSTOCKYARD: nullableNumber(data.vB_ASSETSTOCKYARD),
      submitby: data.submitby || null,
      ...getAssetAuditFields(),
    };

    try {
      if (selectedRecord) {
        await axios.put(`${apiRoot}/update-AssetRepossessedDetails`, payload);
        toast.success("Repossessed asset details updated");
      } else {
        await axios.post(`${apiRoot}/add-AssetRepossessedDetails`, payload);
        toast.success("Repossessed asset details added");
      }
      setModalOpen(false);
      setSelectedRecord(null);
      await fetchRecords();
      scope?.onSaved();
    } catch (error) {
      console.error("Failed to save repossessed asset details", error);
      toast.error("Could not save repossessed asset details");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (row: RepossessedDetailsRow) => {
    const recordId = row.TAREPDRECID ?? row.tarepdrecid;
    if (!recordId) {
      toast.error("Repossessed details record ID is missing");
      return;
    }
    try {
      await axios.delete(`${apiRoot}/delete-AssetRepossessedDetails`, {
        params: { TAREPDRECID: recordId },
      });
      toast.success("Repossessed asset details deleted");
      await fetchRecords();
      scope?.onSaved();
    } catch (error) {
      console.error("Failed to delete repossessed asset details", error);
      toast.error("Could not delete repossessed asset details");
    }
  };

  const editRecord = (row: RepossessedDetailsRow) => {
    if (!row.TAREPDRECID && !row.tarepdrecid) {
      toast.error("Repossessed details record ID is missing");
      return;
    }
    setSelectedRecord({
      ...row,
      reposessiondate: dateInput(row.reposessiondate),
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
        <h1 className="text-3xl font-bold">Asset Repossessed Details</h1>
        <p className="mt-1 text-sm text-muted-foreground">Manage repossessed asset records</p>
      </header>

      <ReusableDataTable<RepossessedDetailsRow>
        title="Repossessed Asset Details"
        initialData={visibleRecords}
        columns={columns}
        showUnmappedFields
        loading={loading || saving}
        onUpdate={editRecord}
        onDelete={handleDelete}
        keyMappings={{
          TAREPDRECID: "Record ID",
          tarecrecid: "Recovery Case ID",
          cifid: "CIF ID",
          loanid: "Loan ID",
          assetid: "Asset ID",
          vB_ASSETLOGISTICCOMPANY: "Asset Logistic Company",
          reposessiondate: "Repossession Date",
          reposessiondescription: "Repossession Description",
          vB_ASSETSTOCKYARD: "Asset Stockyard",
          submitby: "Submitted By",
          updateby: "Updated By",
          updatedate: "Updated Date",
        }}
        headerActions={(
          <div className="flex gap-2">
            <Button onClick={openAddModal}>Add Repossessed Details</Button>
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
        title={selectedRecord ? "Edit Repossessed Details" : "Add Repossessed Details"}
        onSubmit={handleSubmit}
      />
    </main>
  );
}
