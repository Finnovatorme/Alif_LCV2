export type AssetWorkflowContext = {
  tarcrecid?: number;
  cifid?: number;
  loanid?: number;
  assetid?: number;
  tareccrecid?: number;
};

function queryNumber(params: URLSearchParams, key: string): number | undefined {
  const value = params.get(key);
  if (!value) return undefined;
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? number : undefined;
}

export function readAssetWorkflowContext(): AssetWorkflowContext {
  if (typeof window === "undefined") return {};
  const params = new URLSearchParams(window.location.search);
  return {
    tarcrecid: queryNumber(params, "TARCRECID"),
    cifid: queryNumber(params, "CIFID"),
    loanid: queryNumber(params, "LOANID"),
    assetid: queryNumber(params, "ASSETID"),
    tareccrecid: queryNumber(params, "TARECCRECID"),
  };
}

function fieldNumber(record: object, key: string): number | undefined {
  const fields = record as Record<string, unknown>;
  const value = fields[key] ?? fields[key.toLowerCase()] ?? fields[key.toUpperCase()];
  if (value === null || value === undefined || value === "") return undefined;
  const number = Number(value);
  return Number.isFinite(number) ? number : undefined;
}

export function filterAssetWorkflowRecords<T extends object>(
  records: T[],
  context: AssetWorkflowContext,
): T[] {
  if (!context.tarcrecid) return records;
  return records.filter((record) => {
    if (fieldNumber(record, "tarcrecid") !== context.tarcrecid) return false;
    if (context.tareccrecid && fieldNumber(record, "tareccrecid") !== context.tareccrecid) return false;
    return true;
  });
}
