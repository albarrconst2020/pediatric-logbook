import { getAuth } from "firebase/auth";
import { getUserPermissions } from "./role";

export function getCurrentUserPermissions(): string[] {
  const auth = getAuth();
  const user = auth.currentUser;

  if (!user || !user.email) return [];

  const username = user.email.split("@")[0];
  return getUserPermissions(username);
}
