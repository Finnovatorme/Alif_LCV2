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

type LegalNoticeForm = {
  tarcrecid: number;
  cifid: number;
  loanid: number | null;
  noticerequired: boolean | null;
  vB_LEGALNOTICEREASON: number | null;
  vB_LEGALNOTICECHANNEL: number | null;
  noticedate: string | null;
  deliverydate: string | null;
  noticeperiodindays: number | null;
  noticedetails: string | null;
  noticeexpirydate: string | null;
  updateby: string | null;
  updatedate: string | null;
};

type LegalNoticeRow = LegalNoticeForm & {
  id: number;
  TALNRECID?: number;
  talnrecid?: number | null;
};

type ApiLegalNotice = Partial<LegalNoticeRow> & {
  TALNRECID?: number | string;
  [key: string]: unknown;
};

const apiRoot = "https://demo.finnovator.com.sa:8015/api/Assets";

function extractRows(responseData: unknown): ApiLegalNotice[] {
  if (!responseData) return [];
  if (Array.isArray(responseData)) return responseData.filter(Boolean) as ApiLegalNotice[];
  if (typeof responseData !== "object") return [];

  const data = responseData as Record<string, unknown>;
  for (const key of ["data", "DATA", "result", "Result", "items", "Items"]) {
    const nested = data[key];
    if (Array.isArray(nested)) return nested.filter(Boolean) as ApiLegalNotice[];
  }
  return [data as ApiLegalNotice];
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

function mapRow(item: ApiLegalNotice, index: number): LegalNoticeRow {
  const rawId = item.TALNRECID ?? item.talnrecid;
  const recordId = Number(rawId);
  return {
    id: Number.isFinite(recordId) && recordId !== 0 ? recordId : index + 1,
    TALNRECID: Number.isFinite(recordId) && recordId !== 0 ? recordId : undefined,
    talnrecid: nullableNumber(item.talnrecid ?? item.TALNRECID),
    tarcrecid: Number(item.tarcrecid ?? item.TARCRECID ?? 0),
    cifid: Number(item.cifid ?? item.CIFID ?? 0),
    loanid: nullableNumber(item.loanid ?? item.LOANID),
    noticerequired: (item.noticerequired ?? item.NOTICEREQUIRED ?? null) as boolean | null,
    vB_LEGALNOTICEREASON: nullableNumber(item.vB_LEGALNOTICEREASON ?? item.VB_LEGALNOTICEREASON),
    vB_LEGALNOTICECHANNEL: nullableNumber(item.vB_LEGALNOTICECHANNEL ?? item.VB_LEGALNOTICECHANNEL),
    noticedate: (item.noticedate ?? item.NOTICEDATE ?? null) as string | null,
    deliverydate: (item.deliverydate ?? item.DELIVERYDATE ?? null) as string | null,
    noticeperiodindays: nullableNumber(item.noticeperiodindays ?? item.NOTICEPERIODINDAYS),
    noticedetails: (item.noticedetails ?? item.NOTICEDETAILS ?? null) as string | null,
    noticeexpirydate: (item.noticeexpirydate ?? item.NOTICEEXPIRYDATE ?? null) as string | null,
    updateby: (item.updateby ?? item.UPDATEBY ?? null) as string | null,
    updatedate: (item.updatedate ?? item.UPDATEDATE ?? null) as string | null,
  };
}

export default function LegalNoticePage() {
  const [records, setRecords] = useState<LegalNoticeRow[]>([]);
  const scope = useAssetCaseScope();
  const [storedWorkflowContext, setWorkflowContext] = useState<AssetWorkflowContext>({});
  const workflowContext = scope ?? storedWorkflowContext;
  const [selectedRecord, setSelectedRecord] = useState<LegalNoticeRow | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [reasonOptions, setReasonOptions] = useState<Option[]>([]);
  const [channelOptions, setChannelOptions] = useState<Option[]>([]);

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
    noticerequired: true,
  }), [workflowContext]);

  useEffect(() => {
    let mounted = true;
    Promise.all([
      vbValue("vB_LEGALNOTICEREASON"),
      vbValue("vB_LEGALNOTICECHANNEL"),
    ]).then(([reasons, channels]) => {
      if (!mounted) return;
      setReasonOptions(reasons);
      setChannelOptions(channels);
    });
    return () => {
      mounted = false;
    };
  }, []);

  const fetchRecords = useCallback(async () => {
    setLoading(true);
    try {
      const response = await axios.get(`${apiRoot}/get-AssetLegalNotice`);
      setRecords(extractRows(response.data).map(mapRow));
    } catch (error) {
      console.error("Failed to fetch legal notices", error);
      setRecords([]);
      toast.error("Could not load legal notices");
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
        title: "Notice Parties",
        fields: [
          { name: "tarcrecid", label: "Recovery Case ID", type: "number", required: true },
          { name: "cifid", label: "CIF ID", type: "number", required: true },
          { name: "loanid", label: "Loan ID", type: "number" },
        ],
      },
      {
        type: "section",
        title: "Legal Notice",
        fields: [
          { name: "noticerequired", label: "Notice Required", type: "switch" },
          { name: "vB_LEGALNOTICEREASON", label: "Legal Notice Reason", type: "select", options: reasonOptions },
          { name: "vB_LEGALNOTICECHANNEL", label: "Legal Notice Channel", type: "select", options: channelOptions },
          { name: "noticedate", label: "Notice Date", type: "date" },
          { name: "deliverydate", label: "Delivery Date", type: "date" },
          { name: "noticeperiodindays", label: "Notice Period (Days)", type: "number" },
          { name: "noticedetails", label: "Notice Details", type: "textarea" },
          { name: "noticeexpirydate", label: "Notice Expiry Date", type: "date" },
        ],
      },
    ],
    [reasonOptions, channelOptions],
  );

  const columns = useMemo<ColumnDef<LegalNoticeRow>[]>(
    () => [
      { id: "actions", header: "Actions" },
      { accessorKey: "TALNRECID", header: "Notice ID" },
      { accessorKey: "tarcrecid", header: "Recovery Case ID" },
      { accessorKey: "cifid", header: "CIF ID" },
      { accessorKey: "noticerequired", header: "Notice Required" },
      {
        accessorKey: "vB_LEGALNOTICEREASON",
        header: "Notice Reason",
        cell: ({ getValue }) => reasonOptions.find((option) => String(option.value) === String(getValue()))?.label ?? String(getValue() ?? ""),
      },
      { accessorKey: "noticedate", header: "Notice Date" },
    ],
    [reasonOptions, channelOptions],
  );

  const scopedFields = useAssetScopedFields(fields, Boolean(scope));

  const handleSubmit = async (data: LegalNoticeForm) => {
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
      ...(selectedRecord ? { talnrecid: selectedRecord.TALNRECID ?? selectedRecord.talnrecid } : {}),
      tarcrecid: ids.tarcrecid!,
      cifid: ids.cifid,
      loanid: nullableNumber(data.loanid),
      noticerequired: data.noticerequired === null || data.noticerequired === undefined ? null : Boolean(data.noticerequired),
      vB_LEGALNOTICEREASON: nullableNumber(data.vB_LEGALNOTICEREASON),
      vB_LEGALNOTICECHANNEL: nullableNumber(data.vB_LEGALNOTICECHANNEL),
      noticedate: dateTimeValue(data.noticedate),
      deliverydate: dateTimeValue(data.deliverydate),
      noticeperiodindays: nullableNumber(data.noticeperiodindays) === null
        ? null
        : Math.trunc(nullableNumber(data.noticeperiodindays)!),
      noticedetails: data.noticedetails || null,
      noticeexpirydate: dateTimeValue(data.noticeexpirydate),
      ...getAssetAuditFields(),
    };

    try {
      if (selectedRecord) {
        await axios.put(`${apiRoot}/update-AssetLegalNotice`, payload);
        toast.success("Legal notice updated");
      } else {
        await axios.post(`${apiRoot}/add-AssetLegalNotice`, payload);
        toast.success("Legal notice added");
      }
      setModalOpen(false);
      setSelectedRecord(null);
      await fetchRecords();
      scope?.onSaved();
    } catch (error) {
      console.error("Failed to save legal notice", error);
      toast.error("Could not save legal notice");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (row: LegalNoticeRow) => {
    const recordId = row.TALNRECID ?? row.talnrecid;
    if (!recordId) {
      toast.error("Legal notice ID is missing");
      return;
    }
    try {
      await axios.delete(`${apiRoot}/delete-AssetLegalNotice`, {
        params: { TALNRECID: recordId },
      });
      toast.success("Legal notice deleted");
      await fetchRecords();
      scope?.onSaved();
    } catch (error) {
      console.error("Failed to delete legal notice", error);
      toast.error("Could not delete legal notice");
    }
  };

  const editRecord = (row: LegalNoticeRow) => {
    if (!row.TALNRECID && !row.talnrecid) {
      toast.error("Legal notice ID is missing");
      return;
    }
    setSelectedRecord({
      ...row,
      noticedate: dateInput(row.noticedate),
      deliverydate: dateInput(row.deliverydate),
      noticeexpirydate: dateInput(row.noticeexpirydate),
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
        <h1 className="text-3xl font-bold">Legal Notice</h1>
        <p className="mt-1 text-sm text-muted-foreground">Manage asset legal notices</p>
      </header>

      <ReusableDataTable<LegalNoticeRow>
        title="Legal Notices"
        initialData={visibleRecords}
        columns={columns}
        showUnmappedFields
        loading={loading || saving}
        onUpdate={editRecord}
        onDelete={handleDelete}
        keyMappings={{
          TALNRECID: "Notice ID",
          tarcrecid: "Recovery Case ID",
          cifid: "CIF ID",
          loanid: "Loan ID",
          noticerequired: "Notice Required",
          vB_LEGALNOTICEREASON: "Notice Reason",
          vB_LEGALNOTICECHANNEL: "Notice Channel",
          noticedate: "Notice Date",
          deliverydate: "Delivery Date",
          noticeperiodindays: "Notice Period (Days)",
          noticedetails: "Notice Details",
          noticeexpirydate: "Notice Expiry Date",
          updateby: "Updated By",
          updatedate: "Updated Date",
        }}
        headerActions={(
          <div className="flex gap-2">
            <Button onClick={openAddModal}>Add Legal Notice</Button>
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
        title={selectedRecord ? "Edit Legal Notice" : "Add Legal Notice"}
        onSubmit={handleSubmit}
      />
    </main>
  );
}
