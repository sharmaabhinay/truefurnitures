import { adminGetDoc, adminQuery } from "@/lib/firebase-admin.server";
export async function requireWorkspaceStaff(uid: string) {
  const doc = await adminGetDoc("user_roles",uid);
  const rows = doc ? [doc] : await adminQuery("user_roles",[{field:"user_id",value:uid}]);
  if (!rows.some(r=>["admin","staff"].includes(String(r['role'])) || (Array.isArray(r['roles']) && r['roles'].some(v=>["admin","staff"].includes(String(v)))))) throw new Error("Staff access required.");
}
