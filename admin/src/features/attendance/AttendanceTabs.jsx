import Tabs from '../../components/ui/Tabs'
import PageHeader from '../../layouts/PageHeader'
import { useSession } from '../auth/sessionContext'

/** Title and tabs shared by the team attendance pages. */
export default function AttendanceTabs() {
  const { can } = useSession()
  const tabs = [
    { to: '/manpower', label: 'Employee attendance', end: true },
    can('manpower.attendance_manage') && { to: '/manpower/corrections', label: 'Correction requests' },
    can('manpower.settings') && { to: '/manpower/hours', label: 'Working hours' },
  ].filter(Boolean)
  return (
    <div className="space-y-4">
      <PageHeader title="Manpower & Attendance" subtitle="Attendance is marked by employees themselves; it is not proof of being on site." />
      {tabs.length > 1 && <Tabs label="Attendance" tabs={tabs} />}
    </div>
  )
}
