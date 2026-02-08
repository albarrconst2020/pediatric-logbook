// /lib/roles.ts

// List of users by role
export const roles = {
  fullAccess: ["admin","nurse1","nurse2","nurse3","nurse4","nurse5"], // read/write/delete
  limitedAccess: [
    "nurse6","nurse7","zcmcmcc","pediahead",
    "guest","guest2","guest3","guest4","guest5",
    "guest6","guest7","guest8","guest9"
  ] // read only
};

// Map role to allowed actions
export const permissions = {
  fullAccess: ["read","write","delete"],
  limitedAccess: ["read"]
};

// Function to get permissions for a username
export function getUserPermissions(username: string) {
  if (roles.fullAccess.includes(username)) return permissions.fullAccess;
  if (roles.limitedAccess.includes(username)) return permissions.limitedAccess;
  return []; // no access by default
}
