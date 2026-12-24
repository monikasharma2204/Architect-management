/** The count tiles on the team attendance page and the dashboard. `status` is the matching list filter. */
export const ATTENDANCE_COUNTS = [
  { key: 'total', status: '', label: 'Total employees' },
  { key: 'present', status: 'present', label: 'Present' },
  { key: 'notMarked', status: 'not_marked', label: 'Not marked' },
  { key: 'absent', status: 'absent', label: 'Absent' },
  { key: 'missingCheckOut', status: 'missing_check_out', label: 'Check-out missing' },
  { key: 'weeklyOff', status: 'weekly_off', label: 'Weekly holiday' },
]
