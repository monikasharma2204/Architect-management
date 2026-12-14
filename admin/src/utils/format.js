/** Indian-style currency: ₹ 18,75,000 */
export function formatINR(amount) {
  return `₹ ${Number(amount).toLocaleString('en-IN')}`
}

/** "Ravi Jain" -> "RJ" */
export function initials(name = '') {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('')
}
