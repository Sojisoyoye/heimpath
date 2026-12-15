/**
 * Legal Entity Constants
 * Single source of truth for the company details shown in the Impressum
 * (§5 DDG) and other legal pages.
 *
 * TODO: Replace every bracketed placeholder with the real company data before
 * public launch. `bun run check:legal` (with ENFORCE_LEGAL_PLACEHOLDERS=true,
 * set in the production deploy job) fails while any value still contains a
 * "[" placeholder or a required field is empty.
 */

import { CONTACT_EMAIL } from "./index"

/******************************************************************************
                              Types
******************************************************************************/

export interface ILegalEntity {
  brandName: string
  /** Full legal name including the legal form (e.g. "HeimPath UG (haftungsbeschränkt)"), §5 Abs. 1 Nr. 1 DDG. */
  legalName: string
  representative: string
  street: string
  postalCodeCity: string
  country: string
  /** Optional phone number; leave empty to show none. */
  phone: string
  /**
   * Second fast, direct contact channel besides email (§5 Abs. 1 Nr. 2 DDG):
   * a phone number or this contact form (ECJ C-649/17). The legal check
   * requires at least one of the two.
   */
  contactFormPath: string
  email: string
  registerCourt: string
  registerNumber: string
  /** USt-IdNr. per §27a UStG — leave empty if none has been issued. */
  vatId: string
  /** Editorially responsible person per §18 Abs. 2 MStV. */
  editorialResponsibleName: string
  editorialResponsibleAddress: string
}

/******************************************************************************
                              Constants
******************************************************************************/

export const LEGAL_ENTITY: ILegalEntity = {
  brandName: "HeimPath",
  legalName: "[Company legal name to be added]",
  representative: "[Managing director / founder name to be added]",
  street: "[Street address]",
  postalCodeCity: "[Postal code, City]",
  country: "Germany",
  phone: "",
  contactFormPath: "/contact",
  email: CONTACT_EMAIL,
  registerCourt: "[Amtsgericht]",
  registerNumber: "[HRB number]",
  vatId: "[VAT ID to be added, e.g., DE XXXXXXXXX]",
  editorialResponsibleName: "[Name]",
  editorialResponsibleAddress: "[Address]",
}

/**
 * Seller details as printed in the terms and the order confirmation. The API
 * (/subscriptions/passes, from the backend LEGAL_ENTITY_* settings) is the
 * source; this is the prerender fallback.
 */
export const SELLER_FALLBACK = {
  name: LEGAL_ENTITY.legalName,
  address: `${LEGAL_ENTITY.street}, ${LEGAL_ENTITY.postalCodeCity}, ${LEGAL_ENTITY.country}`,
  email: LEGAL_ENTITY.email,
}
