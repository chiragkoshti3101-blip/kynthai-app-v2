/**
 * No package or advisory exemptions. Every high or critical finding blocks CI.
 * Keep these helpers for the shared audit runner and existing callers.
 */
export function isAllowlistedPackage() {
  return false;
}

export function isAllowlistedAdvisory() {
  return false;
}

export function allowlistSize() {
  return 0;
}
