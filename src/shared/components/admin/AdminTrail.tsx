import { createContext, useContext } from 'react';

export interface AdminTrailLink {
  label: string;
  to: string;
}

/**
 * Where a dashboard page sits: the dashboard itself, the section of the sidebar it belongs to, and whether the page
 * is the section's own list (`nested: false`) or something inside it, such as an editor.
 */
export interface AdminTrail {
  home: AdminTrailLink;
  section: AdminTrailLink | null;
  nested: boolean;
}

const AdminTrailContext = createContext<AdminTrail | null>(null);

/** The layout of the dashboard knows the section from the address and hands it to the pages. */
export const AdminTrailProvider = AdminTrailContext.Provider;

export function useAdminTrail(): AdminTrail | null {
  return useContext(AdminTrailContext);
}
