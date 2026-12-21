export type AssetCaseSelection = {
  tmcarecid: number;
  cifid: number;
  tctrecid: number;
};

const storageKey = "assetCaseSelection";

function isSelection(value: unknown): value is AssetCaseSelection {
  if (!value || typeof value !== "object") return false;
  const selection = value as Partial<AssetCaseSelection>;
  return typeof selection.tmcarecid === "number" && Number.isFinite(selection.tmcarecid) && selection.tmcarecid > 0 &&
    typeof selection.cifid === "number" && Number.isFinite(selection.cifid) && selection.cifid > 0 &&
    typeof selection.tctrecid === "number" && Number.isFinite(selection.tctrecid) && selection.tctrecid >= 0;
}

export function saveAssetCaseSelection(selection: AssetCaseSelection) {
  sessionStorage.setItem(storageKey, JSON.stringify(selection));
}

export function readAssetCaseSelection(): AssetCaseSelection | null {
  try {
    const value: unknown = JSON.parse(sessionStorage.getItem(storageKey) || "null");
    return isSelection(value) ? value : null;
  } catch {
    return null;
  }
}
