// [FRONTEND · React] src/lib/fleetApi.ts
// Every call to the fleet endpoints lives here. Pages never build URLs themselves.
// Built on YOUR apiClient(path, options): it attaches the Bearer token and silently
// refreshes + retries once on ACCESS_TOKEN_EXPIRED. Errors arrive as ApiError
// (message = the backend's `error` text, code = its `code`).
import { apiClient, apiDownload, apiOpen, apiUpload } from './apiClient';
import type {
  AdminEditRequest,
  AdminUser,
  CheckpointPreset,
  CreatedOrganization,
  EditRequestScope,
  NewOrganizationPayload,
  OrgDetail,
  OrgOverview,
  OrgTemplateStep,
  OrgUserTrips,
  Organization,
  TemplateStepPayload,
} from '../types/admin';
import type { EmailDetail, EmailItem, EmailList, EmailSettings } from '../types/email';
import type { RoleName } from '../types/roles';
import type {
  ActiveOrder,
  DispatcherDriverDetail,
  DispatcherDriverRow,
  DriverSummary,
  EditAccessState,
  Equipment,
  EquipmentKind,
  EquipmentStatus,
  HoursSummary,
  NewEquipmentPayload,
  NewPayRatePayload,
  NewEditRequestPayload,
  NewOrderPayload,
  NewTripPayload,
  PayRate,
  PresenceSnapshot,
  RideDetail,
  StepTimesPayload,
  Trip,
  TripDocument,
  TripResources,
} from '../types/trips';

const equipmentPath = (kind: EquipmentKind) => (kind === 'truck' ? 'trucks' : 'trailers');

const get = <T>(path: string) => apiClient<T>(path);

const send = <T>(method: 'POST' | 'PATCH' | 'PUT' | 'DELETE', path: string, body?: unknown) =>
  apiClient<T>(path, {
    method,
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });

const listRequests = (scope: EditRequestScope) =>
  get<{ requests: AdminEditRequest[] }>(`/api/admin/edit-requests?scope=${scope}`).then((r) => r.requests);

export const adminApi = {
  listUsers: () => get<{ users: AdminUser[] }>('/api/admin/users').then((r) => r.users),
  listOrganizations: () =>
    get<{ organizations: Organization[] }>('/api/admin/organizations').then((r) => r.organizations),
  // Organizations (admin home) and what is inside one
  orgOverview: () => get<{ organizations: OrgOverview[] }>('/api/admin/organizations/overview').then((r) => r.organizations),
  orgDetail: (orgId: number, role?: 'dispatcher' | 'driver') =>
    get<OrgDetail>(`/api/admin/organizations/${orgId}${role ? `?role=${role}` : ''}`),
  userTrips: (orgId: number, userId: number) => get<OrgUserTrips>(`/api/admin/organizations/${orgId}/users/${userId}/trips`),

  // Dispatcher requests for extra step-time edits
  pendingEditRequestCount: () => get<{ count: number }>('/api/admin/edit-requests/count').then((r) => r.count),
  listPendingEditRequests: () => listRequests('pending'),
  listActiveEditWindows: () => listRequests('active'),
  listEditRequestHistory: () => listRequests('history'),
  approveEditRequest: (id: number, durationMinutes: number) =>
    send<unknown>('POST', `/api/admin/edit-requests/${id}/approve`, { durationMinutes }),
  denyEditRequest: (id: number, note?: string) => send<unknown>('POST', `/api/admin/edit-requests/${id}/deny`, { note }),
  revokeEditWindow: (id: number) => send<unknown>('POST', `/api/admin/edit-requests/${id}/revoke`),

  // Emails sent to an address nobody owns (typos, old addresses, strangers)
  unmatchedEmails: () =>
    get<{ items: { id: number; from: string | null; recipient: string; subject: string | null; receivedAt: string; reason: string | null }[] }>('/api/admin/emails/unmatched').then((r) => r.items),

  // The steps (checkpoints) an organization wants on every trip
  checkpointPresets: () => get<{ presets: CheckpointPreset[] }>('/api/admin/checkpoint-presets').then((r) => r.presets),
  orgCheckpoints: (orgId: number) =>
    get<{ steps: OrgTemplateStep[] }>(`/api/admin/organizations/${orgId}/checkpoints`).then((r) => r.steps),
  saveOrgCheckpoints: (orgId: number, steps: TemplateStepPayload[]) =>
    send<{ steps: OrgTemplateStep[] }>('PUT', `/api/admin/organizations/${orgId}/checkpoints`, { steps }).then((r) => r.steps),

  createOrganization: (payload: NewOrganizationPayload) =>
    send<{ organization: CreatedOrganization }>('POST', '/api/admin/organizations', payload).then((r) => r.organization),
  assignAccess: (userId: number, role: RoleName, orgId: number | null) =>
    send<{ user: AdminUser }>('PATCH', `/api/admin/users/${userId}/access`, { role, orgId }).then((r) => r.user),
};

export const driverApi = {
  listTrips: () => get<{ trips: Trip[] }>('/api/driver/trips').then((r) => r.trips),
  // One step at a time: start it, complete it, or (within 30 minutes) undo it / change its times.
  startStep: (tripId: number, key: string) =>
    send<{ trip: Trip }>('POST', `/api/driver/trips/${tripId}/checkpoints/${key}/start`).then((r) => r.trip),
  completeStep: (tripId: number, key: string) =>
    send<{ trip: Trip }>('POST', `/api/driver/trips/${tripId}/checkpoints/${key}/complete`).then((r) => r.trip),
  undoStep: (tripId: number, key: string) =>
    send<{ trip: Trip }>('POST', `/api/driver/trips/${tripId}/checkpoints/${key}/undo`).then((r) => r.trip),
  editStepTimes: (tripId: number, key: string, payload: StepTimesPayload) =>
    send<{ trip: Trip }>('PATCH', `/api/driver/trips/${tripId}/checkpoints/${key}/times`, payload).then((r) => r.trip),
  getHours: () => get<HoursSummary>('/api/driver/hours'),

  // Proof of delivery: a photo (camera or gallery) or a PDF, uploaded to the server
  uploadPod: (tripId: number, file: File) => {
    const form = new FormData();
    form.append('docType', 'pod'); // text fields go before the file
    form.append('file', file);
    return apiUpload<{ trip: Trip }>(`/api/driver/trips/${tripId}/documents`, form).then((r) => r.trip);
  },
  deleteDocument: (docId: number) => send<{ trip: Trip }>('DELETE', `/api/driver/documents/${docId}`).then((r) => r.trip),

  // A new order: the driver answers first. Steps appear only after Accept; Deny removes the ride.
  // Without tripId every ride of the order that is waiting is answered together; with tripId only that ride
  // (a return ride added later on an order the driver already accepted).
  acceptOrder: (orderId: number, tripId?: number) =>
    send<{ response: 'accepted' }>('POST', `/api/driver/orders/${orderId}/accept`, tripId ? { tripId } : {}),
  denyOrder: (orderId: number, reason?: string, tripId?: number) =>
    send<{ response: 'denied' }>('POST', `/api/driver/orders/${orderId}/deny`, { reason, ...(tripId ? { tripId } : {}) }),
};

export const dispatcherApi = {
  listDrivers: () => get<{ drivers: DispatcherDriverRow[] }>('/api/dispatcher/drivers').then((r) => r.drivers),
  getDriver: (driverId: number) => get<DispatcherDriverDetail>(`/api/dispatcher/drivers/${driverId}`),
  getResources: () => get<TripResources>('/api/dispatcher/resources'),
  createTrip: (payload: NewTripPayload) =>
    send<{ trip: Trip }>('POST', '/api/dispatcher/trips', payload).then((r) => r.trip),
  // One order = one driver/truck/trailer + an outbound ride, an inbound ride, or both
  createOrder: (payload: NewOrderPayload) =>
    send<{ trips: Trip[] }>('POST', '/api/dispatcher/orders', payload).then((r) => r.trips),

  // Active rides board, one ride's detail, and cancelling one leg (outbound or inbound) on its own
  listRides: () => get<{ orders: ActiveOrder[] }>('/api/dispatcher/rides').then((r) => r.orders),
  getRide: (tripId: number) => get<RideDetail>(`/api/dispatcher/rides/${tripId}`),
  cancelRide: (tripId: number, reason?: string) =>
    send<{ trip: Trip }>('POST', `/api/dispatcher/rides/${tripId}/cancel`, { reason }).then((r) => r.trip),

  // Downloads: one file, or every document of a trip as a single ZIP
  downloadDocument: (doc: TripDocument) => apiDownload(`/api/dispatcher/documents/${doc.id}/download`, doc.downloadName),
  downloadTripDocuments: (trip: Pick<Trip, 'id' | 'reference'>) =>
    apiDownload(`/api/dispatcher/trips/${trip.id}/documents/download`, `${trip.reference}-documents.zip`),

  // Correct a step's times (one free edit per step; more only inside an admin-approved window)
  editStepTimes: (tripId: number, key: string, payload: StepTimesPayload) =>
    send<{ trip: Trip }>('PATCH', `/api/dispatcher/trips/${tripId}/checkpoints/${key}/times`, payload).then((r) => r.trip),
  getEditAccess: () => get<EditAccessState>('/api/dispatcher/edit-access'),
  requestEditAccess: (payload: NewEditRequestPayload) => send<unknown>('POST', '/api/dispatcher/edit-access/requests', payload),
  cancelEditRequest: (requestId: number) => send<unknown>('POST', `/api/dispatcher/edit-access/requests/${requestId}/cancel`),

  // Trucks and trailers share the same shape; `kind` picks the endpoint.
  listEquipment: (kind: EquipmentKind) =>
    get<{ equipment: Equipment[] }>(`/api/dispatcher/${equipmentPath(kind)}`).then((r) => r.equipment),
  createEquipment: (kind: EquipmentKind, payload: NewEquipmentPayload) =>
    send<{ equipment: Equipment }>('POST', `/api/dispatcher/${equipmentPath(kind)}`, payload).then((r) => r.equipment),
  updateEquipmentStatus: (kind: EquipmentKind, id: number, status: EquipmentStatus) =>
    send<{ equipment: Equipment }>('PATCH', `/api/dispatcher/${equipmentPath(kind)}/${id}`, { status }).then(
      (r) => r.equipment,
    ),

  // Pay rates: append-only history per driver.
  listPayRates: (driverId: number) =>
    get<{ driver: DriverSummary; rates: PayRate[] }>(`/api/dispatcher/drivers/${driverId}/pay-rates`),
  addPayRate: (driverId: number, payload: NewPayRatePayload) =>
    send<{ rate: PayRate }>('POST', `/api/dispatcher/drivers/${driverId}/pay-rates`, payload).then((r) => r.rate),
};

/**
 * The Inbox and the email set-up. One shape, two places: a dispatcher uses their own organization
 * ('/api/dispatcher'), an admin names the organization ('/api/admin/organizations/:orgId').
 */
export function createMailApi(base: string) {
  return {
    list: (status?: string, page = 1) =>
      get<EmailList>(`${base}/emails?${new URLSearchParams({ ...(status ? { status } : {}), page: String(page) })}`),
    attentionCount: () => get<{ attention: number }>(`${base}/emails/count`).then((r) => r.attention),
    get: (id: number) => get<{ email: EmailDetail }>(`${base}/emails/${id}`).then((r) => r.email),
    retry: (id: number, standalone = false) =>
      send<{ email: EmailItem }>('POST', `${base}/emails/${id}/retry`, { standalone }).then((r) => r.email),
    approve: (id: number) => send<{ email: EmailItem }>('POST', `${base}/emails/${id}/approve`).then((r) => r.email),
    dismiss: (id: number) => send<{ email: EmailItem }>('POST', `${base}/emails/${id}/dismiss`).then((r) => r.email),
    openPdf: (id: number) => apiOpen(`${base}/emails/${id}/pdf`),
    downloadOriginal: (id: number) => apiDownload(`${base}/emails/${id}/original`, `email-${id}.eml`),

    settings: () => get<EmailSettings>(`${base}/email-settings`),
    addDriverEmail: (email: string, driverId: number) => send<EmailSettings>('POST', `${base}/email-settings/driver-emails`, { email, driverId }),
    removeDriverEmail: (id: number) => send<EmailSettings>('DELETE', `${base}/email-settings/driver-emails/${id}`),
    // admin only
    updateAddress: (body: { enabled?: boolean; regenerate?: boolean; address?: string }) =>
      send<EmailSettings>('PUT', `${base}/email-settings/address`, body),
    addSender: (email: string, dispatcherUserId: number, note?: string) =>
      send<EmailSettings>('POST', `${base}/email-settings/senders`, { email, dispatcherUserId, note }),
    removeSender: (id: number) => send<EmailSettings>('DELETE', `${base}/email-settings/senders/${id}`),
  };
}
export type MailApi = ReturnType<typeof createMailApi>;
export const dispatcherMail = createMailApi('/api/dispatcher');
export const adminMail = (orgId: number) => createMailApi(`/api/admin/organizations/${orgId}`);

// Online-now row (dispatchers and drivers). The GET is also the heartbeat.
export const presenceApi = {
  heartbeat: () => get<PresenceSnapshot>('/api/presence'),
  leave: () => send<{ ok: true }>('DELETE', '/api/presence'),
};

export const errorMessage = (err: unknown): string =>
  err instanceof Error ? err.message : 'Something went wrong. Please try again.';
