/**
 * Tenant resolution for multi-tenant architecture.
 * For now returns a default tenant; can be extended to resolve from API or context.
 */
export interface Tenant {
  id: string;
  name: string;
  region: string;
  created_at?: string;
}

const DEFAULT_TENANT: Tenant = {
  id: "default-tenant",
  name: "Tamil Nadu Industrial Authority",
  region: "Tamil Nadu",
};

/**
 * Returns the current tenant for the request context.
 * Currently returns the default tenant; later can integrate with API or auth context.
 */
export function getCurrentTenant(): Tenant {
  return DEFAULT_TENANT;
}
