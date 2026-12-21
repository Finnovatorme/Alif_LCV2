"use client";

import { createContext, useContext, useMemo } from "react";
import type { AnyFieldConfig, FieldConfig } from "@/types/field.types";
import type { AssetWorkflowContext } from "./workflowContext";
import axios from "@/utils/axios";

export type AssetCaseScope = AssetWorkflowContext & {
  tmcarecid: number;
  tctrecid: number;
  onSaved: () => void;
};

export const AssetCaseContext = createContext<AssetCaseScope | null>(null);
export const useAssetCaseScope = () => useContext(AssetCaseContext);

export function useAssetScopedFields(fields: AnyFieldConfig[], scoped: boolean) {
  return useMemo(() => {
    const lockIds = (field: FieldConfig) =>
      ["tmcarecid", "tarcrecid", "cifid", "tareccrecid"].includes(field.name)
        ? { ...field, readOnly: scoped || field.readOnly } : field;
    const visible = (field: FieldConfig) => !["tmcarecid", "cifid"].includes(field.name);
    return fields.flatMap<AnyFieldConfig>((field) => field.type === "section"
      ? [{ ...field, fields: field.fields.filter(visible).map(lockIds) }]
      : visible(field) ? [lockIds(field)] : []);
  }, [fields, scoped]);
}

function positiveId(...values: unknown[]): number | undefined {
  for (const value of values) {
    const number = Number(value);
    if (Number.isFinite(number) && number > 0) return number;
  }
  return undefined;
}

export async function resolveAssetIds(
  scope: AssetCaseScope | null,
  context: AssetWorkflowContext,
  selected: object | null,
  form: object,
  recoveryCase = false,
) {
  const record = (selected ?? {}) as Record<string, unknown>;
  const values = form as Record<string, unknown>;
  const tarcrecid = positiveId(scope?.tarcrecid, values.tarcrecid, record.tarcrecid, record.TARCRECID, context.tarcrecid);
  const tmcarecid = positiveId(scope?.tmcarecid, record.tmcarecid, record.TMCARECID);
  let cifid = positiveId(scope?.cifid, record.cifid, record.CIFID, context.cifid);

  const previousCaseId = positiveId(record.tarcrecid, record.TARCRECID, context.tarcrecid);
  if (!recoveryCase && tarcrecid && (!cifid || (!scope && tarcrecid !== previousCaseId))) {
    const response = await axios.get("https://demo.finnovator.com.sa:8015/api/Assets/get-AssetRecoveryCase");
    const body = response.data;
    const rows = Array.isArray(body) ? body : body?.data ?? body?.Data ?? body?.DATA ?? [];
    const match = Array.isArray(rows) ? rows.find((row: Record<string, unknown>) =>
      positiveId(row.TARCRECID, row.tarcrecid) === tarcrecid) : undefined;
    cifid = positiveId(match?.cifid, match?.CIFID);
  }

  if (!cifid || (!recoveryCase && !tarcrecid) || (recoveryCase && !selected && !tmcarecid)) {
    throw new Error("Case identifiers are missing. Open the case from Assets Overview.");
  }
  return { tarcrecid, tmcarecid, cifid };
}
