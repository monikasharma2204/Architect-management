import { Link, useNavigate } from 'react-router-dom'
import Icon from '../../components/icons/Icon'
import Alert from '../../components/ui/Alert'
import Badge from '../../components/ui/Badge'
import Button from '../../components/ui/Button'
import Card from '../../components/ui/Card'
import EmptyState from '../../components/ui/EmptyState'
import ErrorState from '../../components/ui/ErrorState'
import ProgressBar from '../../components/ui/ProgressBar'
import { SkeletonRows } from '../../components/ui/Skeleton'
import { PROJECT_STATUS } from '../../config/access'
import { useLanguage } from '../../i18n/languageContext'
import LanguageToggle from '../../i18n/LanguageToggle'
import { useVisibleModules } from '../../layouts/useVisibleModules'
import AttendanceCard from '../attendance/AttendanceCard'
import { useSession } from '../auth/sessionContext'
import PendingApprovalsWidget from '../dashboard/widgets/PendingApprovalsWidget'
import ProjectCover from '../projects/ProjectCover'
import { projectPlace } from '../projects/projectDisplay'
import { useProjectScope } from '../projects/projectScopeContext'

/**
 * Home page of the Architect, Client, Site Team and Contractor portals: attendance first (for those who
 * mark it), then a few large links, drawings to review, and the person's own projects.
 */
export default function PortalDashboard() {
  const { user, portal, can, attendance } = useSession()
  const { t, lang } = useLanguage()
  const tiles = useVisibleModules().filter((m) => m.key !== 'dashboard')

  return (
    <div lang={lang} className="mx-auto max-w-5xl space-y-7">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-4xl leading-tight">{t('home.hello', { name: user.name })}</h1>
          <p className="mt-1 text-lg text-muted">{t(`portal.intro.${portal}`)}</p>
        </div>
        <LanguageToggle className="sm:hidden" />
      </div>

      {attendance.eligible && <AttendanceCard />}
      {portal === 'contractor' && (
        <Alert tone="info" className="text-base!">
          {t('home.readOnly')}
        </Alert>
      )}

      {tiles.length > 0 && (
        <section aria-labelledby="quick-title">
          <h2 id="quick-title" className="text-2xl">
            {t('home.quick')}
          </h2>
          <ul className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {tiles.map((m) => (
              <li key={m.key}>
                <Link to={m.path} className="flex h-full min-h-24 items-center gap-4 rounded-2xl border border-line bg-white p-5 shadow-card transition-colors hover:border-bronze hover:bg-cream/40">
                  <span className="inline-flex size-14 shrink-0 items-center justify-center rounded-xl bg-cream text-bronze-deep">
                    <Icon name={m.icon} size={28} />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-lg font-semibold leading-snug text-chocolate">{t(`nav.${m.key}`)}</span>
                    <span className="block text-base text-muted">{t(`tile.${m.key}`)}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {can('drawings.approve') && <PendingApprovalsWidget />}
      <MyProjects />
    </div>
  )
}

function MyProjects() {
  const { can } = useSession()
  const { projects, isLoading, error, reload, setProjectId } = useProjectScope()
  const { t } = useLanguage()
  const navigate = useNavigate()

  return (
    <section aria-labelledby="projects-title">
      <h2 id="projects-title" className="text-2xl">
        {t('home.projects')}
      </h2>
      {error && <Card className="mt-3"><ErrorState message={error.message} onRetry={reload} /></Card>}
      {isLoading && !projects.length && <Card className="mt-3 p-6"><SkeletonRows rows={3} /></Card>}
      {!isLoading && !error && !projects.length && (
        <Card className="mt-3"><EmptyState icon="projects" title={t('home.noProjects')} message={t('home.noProjectsText')} /></Card>
      )}
      <ul className="mt-3 grid gap-5 md:grid-cols-2">
        {projects.map((p) => (
          <Card as="li" key={p.id} className="flex flex-col overflow-hidden bg-white">
            {p.hasCover && <ProjectCover project={p} className="aspect-[16/7] w-full rounded-none!" />}
            <div className="flex flex-1 flex-col gap-4 p-5">
              <div>
                <p className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm text-muted">{p.code}</span>
                  <Badge tone={PROJECT_STATUS[p.status].tone} className="text-sm!">{t(`status.${p.status}`)}</Badge>
                </p>
                <h3 className="mt-1 text-2xl leading-tight">{p.name}</h3>
                {projectPlace(p) && <p className="mt-0.5 text-base text-muted">{projectPlace(p)}</p>}
              </div>
              <div>
                <p className="flex justify-between text-base">
                  <span className="text-muted">{t('home.progress')}</span>
                  <strong className="font-semibold tabular-nums text-chocolate">{p.progressPct}%</strong>
                </p>
                <ProgressBar value={p.progressPct} label={`${p.name}: ${t('home.progress')}`} className="mt-1.5 h-2.5" />
              </div>
              <div className="mt-auto flex flex-wrap gap-3">
                {can('drawings.view', p.id) && (
                  <Button
                    icon="drawing"
                    className="min-h-12! flex-1 text-base!"
                    onClick={() => {
                      setProjectId(p.id)
                      navigate('/drawings')
                    }}
                  >
                    {t('home.openDrawings')}
                  </Button>
                )}
                <Button variant="outline" to={`/projects/${p.id}`} className="min-h-12! flex-1 whitespace-nowrap text-base!">
                  {t('home.openProject')}
                </Button>
              </div>
            </div>
          </Card>
        ))}
      </ul>
    </section>
  )
}
