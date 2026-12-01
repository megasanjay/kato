// Usernames nobody can register: role/system names that could be used to
// impersonate staff, plus names that collide with app routes. Matching is
// case-insensitive and ignores ".", "_" and "-", so "Ad.min" and "root_" are
// caught too.

const RESERVED_USERNAMES = new Set([
  // Roles and staff impersonation
  "admin",
  "administrator",
  "root",
  "superuser",
  "sysadmin",
  "system",
  "moderator",
  "mod",
  "staff",
  "owner",
  "support",
  "help",
  "helpdesk",
  "security",
  "official",
  "team",
  "kato",
  "katoapp",

  // Mail/infra names
  "postmaster",
  "hostmaster",
  "webmaster",
  "abuse",
  "noreply",
  "mailer",
  "daemon",

  // Placeholders and ambiguous values
  "user",
  "users",
  "username",
  "guest",
  "anonymous",
  "unknown",
  "null",
  "undefined",
  "none",
  "nil",
  "test",
  "demo",
  "me",
  "self",
  "everyone",
  "all",

  // App routes and API paths
  "api",
  "auth",
  "login",
  "logout",
  "signin",
  "signout",
  "signup",
  "register",
  "profile",
  "settings",
  "account",
  "privacy",
  "terms",
  "forgotpassword",
  "resetpassword",
  "dashboard",
  "static",
  "assets",
  "public",
  "www",
]);

function normalizeUsername(username: string): string {
  return username.trim().toLowerCase().replace(/[._-]/g, "");
}

export function isReservedUsername(username: string): boolean {
  return RESERVED_USERNAMES.has(normalizeUsername(username));
}
