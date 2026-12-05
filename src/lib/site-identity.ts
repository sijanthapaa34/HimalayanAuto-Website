// Single source of truth for the dealership's public identity (website pages).
// Staff-editable showroom settings live in the backend; these are the static
// brand facts shared by every rewritten public surface.

export const SHOWROOM = {
  name: 'Himalayan Auto Nexus',
  tagline: 'Authorized CFMoto showroom',
  address: 'Buddha Chowk-10, Pokhara, Gandaki Province, Nepal',
  phone: '+977 61 560 789',
  phoneHref: 'tel:+97761560789',
  email: 'sales@cfmotopokhara.com.np',
  hours: 'Sun–Fri 10:00–18:00 · Saturday closed',
  mapUrl: 'https://www.google.com/maps/search/?api=1&query=Buddha+Chowk+Pokhara',
} as const;
