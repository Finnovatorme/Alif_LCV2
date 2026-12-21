export function getAssetAuditFields() {
  let updateby: string | null = null;

  if (typeof window !== "undefined") {
    try {
      const authData = localStorage.getItem("authData");
      const parsed = authData ? JSON.parse(authData) : null;
      const userId = parsed?.userId;
      updateby = userId === null || userId === undefined || userId === ""
        ? null
        : String(userId);
    } catch (error) {
      console.error("Could not read userId from authData", error);
    }
  }

  return {
    updateby,
    updatedate: new Date().toISOString(),
  };
}
