/**
 * Legal Entity Constants
 * Single source of truth for the company details shown in the Impressum
 * (§5 DDG) and other legal pages.
 *
 * TODO: Replace every bracketed placeholder with the real company data before
 * public launch. `bun run check:legal` (with ENFORCE_LEGAL_PLACEHOLDERS=true)
 * fails while any value still contains a "[" placeholder.
 */

/******************************************************************************
                              Types
******************************************************************************/

export interface ILegalEntity {
  brandName: string
  legalName: string
  representative: string
  street: string
  postalCodeCity: string
  country: string
  phone: string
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
  phone: "[Phone number to be added]",
  email: "contact@heimpath.com",
  registerCourt: "[Amtsgericht]",
  registerNumber: "[HRB number]",
  vatId: "[VAT ID to be added, e.g., DE XXXXXXXXX]",
  editorialResponsibleName: "[Name]",
  editorialResponsibleAddress: "[Address]",
}
