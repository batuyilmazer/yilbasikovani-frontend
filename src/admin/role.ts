import { createContext, useContext } from 'react';

/**
 * Who is using the panel: the main admin, or an observer who may only look (backend K-025:
 * every non-GET call answers 403 ADMIN_READ_ONLY). Two exceptions: the observer's own matching
 * opt-out, and handling reports (status, note and the actions on a report, backend #32).
 * Sections hide their other actions for observers. The default is read-only, so a section rendered
 * outside the panel never offers actions it cannot do.
 */
export type AdminRole = 'admin' | 'observer';

export const AdminRoleContext = createContext<AdminRole>('observer');

export const useAdminRole = (): AdminRole => useContext(AdminRoleContext);

/** True for the main admin: actions (forms, buttons that change data) are shown. */
export const useCanWrite = (): boolean => useAdminRole() === 'admin';
