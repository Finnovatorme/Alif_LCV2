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

type RegisterCertificateForm = {
  tarcrecid: number;
  cifid: number;
  loanid: number | null;
  assetid: number | null;
  vB_RECOVERYCERTIFICATEAUTHORITY: number | null;
  registerdate: string | null;
  claimamount: number;
  recoverydescription: string | null;
  iscertificateissued: boolean | null;
  certificatereference: string | null;
  issuedate: string | null;
  certificateremarks: string | null;
  submitby: string | null;
  updateby: string | null;
  updatedate: string | null;
};

type RegisterCertificateRow = RegisterCertificateForm & {
  id: number;
  TAREGCRECID?: number;
  taregcrecid?: number | null;
};

type ApiRegisterCertificate = Partial<RegisterCertificateRow> & {
  TAREGCRECID?: number | string;
  [key: string]: unknown;
};

const apiRoot = "https://demo.finnovator.com.sa:8015/api/Assets";

function extractRows(responseData: unknown): ApiRegisterCertificate[] {
  if (!responseData) return [];
  if (Array.isArray(responseData)) return responseData.filter(Boolean) as ApiRegisterCertificate[];
  if (typeof responseData !== "object") return [];

  const data = responseData as Record<string, unknown>;
  for (const key of ["data", "DATA", "result", "Result", "items", "Items"]) {
    const nested = data[key];
    if (Array.isArray(nested)) return nested.filter(Boolean) as ApiRegisterCertificate[];
  }
  return [data as ApiRegisterCertificate];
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

function mapRow(item: ApiRegisterCertificate, index: number): RegisterCertificateRow {
  const rawId = item.TAREGCRECID ?? item.taregcrecid;
  const recordId = Number(rawId);
  return {
    id: Number.isFinite(recordId) && recordId !== 0 ? recordId : index + 1,
    TAREGCRECID: Number.isFinite(recordId) && recordId !== 0 ? recordId : undefined,
    taregcrecid: nullableNumber(item.taregcrecid ?? item.TAREGCRECID),
    tarcrecid: Number(item.tarcrecid ?? item.TARCRECID ?? 0),
    cifid: Number(item.cifid ?? item.CIFID ?? 0),
    loanid: nullableNumber(item.loanid ?? item.LOANID),
    assetid: nullableNumber(item.assetid ?? item.ASSETID),
    vB_RECOVERYCERTIFICATEAUTHORITY: nullableNumber(item.vB_RECOVERYCERTIFICATEAUTHORITY ?? item.VB_RECOVERYCERTIFICATEAUTHORITY),
    registerdate: (item.registerdate ?? item.REGISTERDATE ?? null) as string | null,
    claimamount: Number(item.claimamount ?? item.CLAIMAMOUNT ?? 0),
    recoverydescription: (item.recoverydescription ?? item.RECOVERYDESCRIPTION ?? null) as string | null,
    iscertificateissued: (item.iscertificateissued ?? item.ISCERTIFICATEISSUED ?? null) as boolean | null,
    certificatereference: (item.certificatereference ?? item.CERTIFICATEREFERENCE ?? null) as string | null,
    issuedate: (item.issuedate ?? item.ISSUEDATE ?? null) as string | null,
    certificateremarks: (item.certificateremarks ?? item.CERTIFICATEREMARKS ?? null) as string | null,
    submitby: (item.submitby ?? item.SUBMITBY ?? null) as string | null,
    updateby: (item.updateby ?? item.UPDATEBY ?? null) as string | null,
    updatedate: (item.updatedate ?? item.UPDATEDATE ?? null) as string | null,
  };
}

export default function RegisterCertificatePage() {
  const [records, setRecords] = useState<RegisterCertificateRow[]>([]);
  const scope = useAssetCaseScope();
  const [storedWorkflowContext, setWorkflowContext] = useState<AssetWorkflowContext>({});
  const workflowContext = scope ?? storedWorkflowContext;
  const [selectedRecord, setSelectedRecord] = useState<RegisterCertificateRow | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [authorityOptions, setAuthorityOptions] = useState<Option[]>([]);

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
    vbValue("vB_RECOVERYCERTIFICATEAUTHORITY").then((options) => {
      if (mounted) setAuthorityOptions(options);
    });
    return () => {
      mounted = false;
    };
  }, []);

  const fetchRecords = useCallback(async () => {
    setLoading(true);
    try {
      const response = await axios.get(`${apiRoot}/get-AssetRegisterCertificate`);
      setRecords(extractRows(response.data).map(mapRow));
    } catch (error) {
      console.error("Failed to fetch register certificates", error);
      setRecords([]);
      toast.error("Could not load register certificates");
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
        title: "Register Certificate",
        fields: [
          { name: "vB_RECOVERYCERTIFICATEAUTHORITY", label: "Certificate Authority", type: "select", options: authorityOptions },
          { name: "registerdate", label: "Register Date", type: "date" },
          { name: "claimamount", label: "Claim Amount", type: "number", required: true },
          { name: "recoverydescription", label: "Recovery Description", type: "textarea" },
          { name: "iscertificateissued", label: "Certificate Issued", type: "switch" },
          { name: "certificatereference", label: "Certificate Reference", type: "input" },
          { name: "issuedate", label: "Issue Date", type: "date" },
          { name: "certificateremarks", label: "Certificate Remarks", type: "textarea" },
        ],
      },
    ],
    [authorityOptions],
  );

  const columns = useMemo<ColumnDef<RegisterCertificateRow>[]>(
    () => [
      { id: "actions", header: "Actions" },
      { accessorKey: "TAREGCRECID", header: "Record ID" },
      { accessorKey: "tarcrecid", header: "Recovery Case ID" },
      { accessorKey: "cifid", header: "CIF ID" },
      {
        accessorKey: "vB_RECOVERYCERTIFICATEAUTHORITY",
        header: "Certificate Authority",
        cell: ({ getValue }) => authorityOptions.find((option) => String(option.value) === String(getValue()))?.label ?? String(getValue() ?? ""),
      },
      { accessorKey: "claimamount", header: "Claim Amount" },
      { accessorKey: "iscertificateissued", header: "Certificate Issued" },
      { accessorKey: "certificatereference", header: "Certificate Reference" },
    ],
    [authorityOptions],
  );

  const scopedFields = useAssetScopedFields(fields, Boolean(scope));

  const handleSubmit = async (data: RegisterCertificateForm) => {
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
      ...(selectedRecord ? { taregcrecid: selectedRecord.TAREGCRECID ?? selectedRecord.taregcrecid } : {}),
      tarcrecid: ids.tarcrecid!,
      cifid: ids.cifid,
      loanid: nullableNumber(data.loanid),
      assetid: nullableNumber(data.assetid),
      vB_RECOVERYCERTIFICATEAUTHORITY: nullableNumber(data.vB_RECOVERYCERTIFICATEAUTHORITY),
      registerdate: dateTimeValue(data.registerdate),
      claimamount: Number(data.claimamount),
      recoverydescription: data.recoverydescription || null,
      iscertificateissued: data.iscertificateissued === null || data.iscertificateissued === undefined ? null : Boolean(data.iscertificateissued),
      certificatereference: data.certificatereference || null,
      issuedate: dateTimeValue(data.issuedate),
      certificateremarks: data.certificateremarks || null,
      submitby: data.submitby || null,
      ...getAssetAuditFields(),
    };

    try {
      if (selectedRecord) {
        await axios.put(`${apiRoot}/update-AssetRegisterCertificate`, payload);
        toast.success("Register certificate updated");
      } else {
        await axios.post(`${apiRoot}/add-AssetRegisterCertificate`, payload);
        toast.success("Register certificate added");
      }
      setModalOpen(false);
      setSelectedRecord(null);
      await fetchRecords();
      scope?.onSaved();
    } catch (error) {
      console.error("Failed to save register certificate", error);
      toast.error("Could not save register certificate");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (row: RegisterCertificateRow) => {
    const recordId = row.TAREGCRECID ?? row.taregcrecid;
    if (!recordId) {
      toast.error("Register certificate record ID is missing");
      return;
    }
    try {
      await axios.delete(`${apiRoot}/delete-AssetRegisterCertificate`, {
        params: { TAREGCRECID: recordId },
      });
      toast.success("Register certificate deleted");
      await fetchRecords();
      scope?.onSaved();
    } catch (error) {
      console.error("Failed to delete register certificate", error);
      toast.error("Could not delete register certificate");
    }
  };

  const editRecord = (row: RegisterCertificateRow) => {
    if (!row.TAREGCRECID && !row.taregcrecid) {
      toast.error("Register certificate record ID is missing");
      return;
    }
    setSelectedRecord({
      ...row,
      registerdate: dateInput(row.registerdate),
      issuedate: dateInput(row.issuedate),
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
        <h1 className="text-3xl font-bold">Asset Register Certificate</h1>
        <p className="mt-1 text-sm text-muted-foreground">Manage asset recovery register certificates</p>
      </header>

      <ReusableDataTable<RegisterCertificateRow>
        title="Register Certificates"
        initialData={visibleRecords}
        columns={columns}
        showUnmappedFields
        loading={loading || saving}
        onUpdate={editRecord}
        onDelete={handleDelete}
        keyMappings={{
          TAREGCRECID: "Record ID",
          tarcrecid: "Recovery Case ID",
          cifid: "CIF ID",
          loanid: "Loan ID",
          assetid: "Asset ID",
          vB_RECOVERYCERTIFICATEAUTHORITY: "Certificate Authority",
          registerdate: "Register Date",
          claimamount: "Claim Amount",
          recoverydescription: "Recovery Description",
          iscertificateissued: "Certificate Issued",
          certificatereference: "Certificate Reference",
          issuedate: "Issue Date",
          certificateremarks: "Certificate Remarks",
          submitby: "Submitted By",
          updateby: "Updated By",
          updatedate: "Updated Date",
        }}
        headerActions={(
          <div className="flex gap-2">
            <Button onClick={openAddModal}>Add Register Certificate</Button>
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
        title={selectedRecord ? "Edit Register Certificate" : "Add Register Certificate"}
        onSubmit={handleSubmit}
      />
    </main>
  );
}
