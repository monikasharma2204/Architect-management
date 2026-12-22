/** Toast text after a review decision, by the version's new state. */
export const DONE_TEXT = {
  gfc: (r) => `${r.revisionLabel} approved. It is now the current GFC drawing.`,
  rejected: (r) => `Changes requested on ${r.revisionLabel}.`,
  withdrawn: (r) => `${r.revisionLabel} withdrawn.`,
}
