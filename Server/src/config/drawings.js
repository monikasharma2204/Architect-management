/**
 * Starting lists for the Drawings & Documents module. The seed writes them once; after that they are
 * edited in the Admin app (Drawings → Settings) and the seed only adds rows that are missing.
 */

/** Drawing disciplines. `code` is the drawing-number prefix (P-101). */
export const DEFAULT_DISCIPLINES = [
  { key: 'architectural', name: 'Architectural', code: 'A' },
  { key: 'structural', name: 'Structural', code: 'S' },
  { key: 'civil', name: 'Civil', code: 'C' },
  { key: 'electrical', name: 'Electrical', code: 'E' },
  { key: 'plumbing', name: 'Plumbing', code: 'P' },
  { key: 'hvac', name: 'HVAC', code: 'H' },
  { key: 'fire', name: 'Fire Fighting', code: 'F' },
  { key: 'interior', name: 'Interior', code: 'I' },
  { key: 'landscape', name: 'Landscape', code: 'L' },
  { key: 'it_elv', name: 'IT / ELV', code: 'IT' },
]

/** Consultant designations and the disciplines suggested for each. */
export const DEFAULT_DESIGNATIONS = [
  { name: 'Structural Engineer', disciplines: ['structural', 'civil'] },
  { name: 'MEP Consultant', disciplines: ['electrical', 'plumbing', 'hvac', 'fire'] },
  { name: 'IT Consultant', disciplines: ['it_elv'] },
  { name: 'Landscape Consultant', disciplines: ['landscape'] },
  { name: 'Interior Designer', disciplines: ['interior'] },
  { name: 'Fire Consultant', disciplines: ['fire'] },
]

/**
 * Issue statuses. `gfc` and `under_review` are built in. The others are the client-confirmed
 * Architect classifications (17 Dec 2026). Only GFC is ever visible to Site Team and Contractors.
 */
export const GFC = 'gfc'
export const UNDER_REVIEW = 'under_review'
export const DEFAULT_ISSUE_STATUSES = [
  { key: GFC, name: 'GFC (Good for Construction)', isGfc: true, isSystem: true },
  { key: 'for_information', name: 'For Information' },
  { key: 'preliminary', name: 'Preliminary' },
  { key: 'tender', name: 'Tender' },
  { key: 'for_coordination', name: 'For Coordination' },
  { key: UNDER_REVIEW, name: 'Under Review', isSystem: true },
]

/**
 * Categories for "other project documents". These never carry a GFC classification: they are
 * stored as issued records with their own versions. Shop and as-built drawings are kept here as
 * records; drawings that must go through GFC approval are uploaded as drawings.
 */
export const DOCUMENT_CATEGORIES = [
  { key: 'site_instruction', name: 'Site Instruction' },
  { key: 'client_instruction', name: 'Client Instruction' },
  { key: 'architect_instruction', name: 'Architect Instruction' },
  { key: 'specification', name: 'Specification' },
  { key: 'material_submittal', name: 'Material Submittal' },
  { key: 'method_statement', name: 'Method Statement' },
  { key: 'shop_drawing', name: 'Shop Drawing' },
  { key: 'as_built', name: 'As-built Drawing' },
  { key: 'inspection_record', name: 'Inspection Record' },
  { key: 'certificate', name: 'Certificate' },
  { key: 'photo', name: 'Photographs' },
  { key: 'boq', name: 'BOQ' },
  { key: 'contract', name: 'Contract' },
  { key: 'report', name: 'Report' },
  { key: 'minutes', name: 'Minutes of Meeting' },
  { key: 'other', name: 'Other' },
]
export const DOCUMENT_CATEGORY_KEYS = DOCUMENT_CATEGORIES.map((c) => c.key)

/** Editable settings (app_settings) and their starting values. */
export const SETTING_KEYS = {
  uploadMaxBytes: 'drawings.uploadMaxBytes',
  revisionPrefix: 'drawings.revisionPrefix',
}
export const DEFAULT_SETTINGS = {
  [SETTING_KEYS.uploadMaxBytes]: 100 * 1024 * 1024,
  [SETTING_KEYS.revisionPrefix]: 'V',
}

/**
 * Allowed file types. `magic` lists the byte signatures a real file of that type starts with, so a
 * renamed file (an .exe called plan.pdf) is refused. DXF is text, checked separately. `preview` marks
 * types the browser can show inline.
 */
const PDF = [[0x25, 0x50, 0x44, 0x46]] // %PDF
const ZIP = [[0x50, 0x4b, 0x03, 0x04]] // docx, xlsx
const OLE = [[0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]] // doc, xls
export const FILE_TYPES = {
  pdf: { mime: 'application/pdf', magic: PDF, preview: true },
  dwg: { mime: 'image/vnd.dwg', magic: [[0x41, 0x43, 0x31, 0x30]] }, // AC10xx
  dxf: { mime: 'image/vnd.dxf', text: true },
  xls: { mime: 'application/vnd.ms-excel', magic: OLE },
  xlsx: { mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', magic: ZIP },
  doc: { mime: 'application/msword', magic: OLE },
  docx: { mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', magic: ZIP },
  jpg: { mime: 'image/jpeg', magic: [[0xff, 0xd8, 0xff]], preview: true },
  jpeg: { mime: 'image/jpeg', magic: [[0xff, 0xd8, 0xff]], preview: true },
  png: { mime: 'image/png', magic: [[0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]], preview: true },
  webp: { mime: 'image/webp', webp: true, preview: true },
}
export const ALLOWED_EXTENSIONS = Object.keys(FILE_TYPES)

/** Bytes needed from the start of a file to check its type. */
export const SIGNATURE_BYTES = 16

/**
 * Whether the first bytes of a file match its extension, so a renamed file (an .exe called
 * plan.pdf) is refused. DXF is plain text: it must not contain NUL bytes and must start with a
 * DXF group code. WEBP is RIFF....WEBP.
 */
export function matchesSignature(extension, head) {
  const type = FILE_TYPES[extension]
  if (!type || !head?.length) return false
  if (type.text) {
    if (head.includes(0)) return false
    return /^\s*(0|999)\s*$/m.test(head.toString('latin1').split(/\r?\n/).slice(0, 2).join('\n'))
  }
  if (type.webp) return head.subarray(0, 4).toString('latin1') === 'RIFF' && head.subarray(8, 12).toString('latin1') === 'WEBP'
  return type.magic.some((bytes) => bytes.every((byte, i) => head[i] === byte))
}
