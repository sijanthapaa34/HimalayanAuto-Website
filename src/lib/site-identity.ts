// The logo name is a presentation constant. Staff-editable showroom details
// are supplied by the Spring backend.

export const SHOWROOM = {
  name: 'Himalayan Auto Nexus',
  /** Fallback address used in structured data when backend settings are unavailable. */
  address: 'Buddha Chowk, Pokhara, Gandaki Province, Nepal',
  /** Verified phone — used as fallback in structured data only. */
  phone: '+977-61-540788',
} as const;

export const showroomPhoneHref = (phone: string | null | undefined) =>
  phone ? `tel:${phone.replace(/[^+\d]/g, '')}` : null;

export const showroomMapUrl = (address: string | null | undefined) =>
  address
    ? `https://maps.app.goo.gl/2p7Lke8SJ1EnNjjJ9`
    : null;
