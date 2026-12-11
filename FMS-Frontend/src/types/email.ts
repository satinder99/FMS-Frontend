// [FRONTEND · React] src/types/email.ts
// Itineraries received by email: the Inbox and the set-up (receiving address, senders, driver emails).
export type EmailStatus = 'created' | 'needs_attention' | 'rejected' | 'ignored' | 'duplicate' | 'quarantined' | 'dismissed';

export interface EmailItem {
  id: number;
  status: EmailStatus;
  reasonCode: string | null;
  /** Plain-language explanation of what went wrong / what to do (null when an order was created) */
  reason: string | null;
  from: string | null;
  subject: string | null;
  receivedAt: string;
  pdfFilename: string | null;
  hasPdf: boolean;
  tripNumber: string | null;
  orderId: number | null;
  orderReference: string | null;
  tripId: number | null;
  tripReference: string | null;
  driverName: string | null;
  dispatcherName: string | null;
  attempts: number;
  resolvedByName: string | null;
  resolvedAt: string | null;
  canRetry: boolean;
  canApprove: boolean;
  canDismiss: boolean;
  /** "Create as its own order" is offered (a return itinerary with no open outbound order) */
  canStandalone: boolean;
}

export interface EmailDetail extends EmailItem {
  recipient: string;
  toAddresses: string[];
  messageId: string | null;
  verdicts: Record<string, string | null> | null;
  parsed: unknown;
  extractedText: string | null;
}

export interface EmailList {
  items: EmailItem[];
  hasMore: boolean;
  counts: Partial<Record<EmailStatus, number>>;
  /** Emails waiting for a person (needs attention + quarantined + rejected that can be retried) */
  attention: number;
}

export interface EmailSettings {
  inboundAddress: { address: string; enabled: boolean } | null;
  inboundDomain: string | null;
  senders: { id: number; email: string; dispatcherUserId: number; dispatcherName: string; note: string | null }[];
  driverEmails: { id: number; email: string; driverId: number; driverName: string }[];
  dispatchers: { id: number; name: string }[];
  drivers: { id: number; name: string }[];
}
