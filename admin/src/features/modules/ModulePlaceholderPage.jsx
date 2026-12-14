import Card from '../../components/ui/Card'
import Icon from '../../components/icons/Icon'
import PageHeader from '../../layouts/PageHeader'

/**
 * Generic page for modules whose screens are not built yet.
 * It is driven entirely by the module's entry in config/modules.js.
 */
export default function ModulePlaceholderPage({ module }) {
  return (
    <div className="space-y-6">
      <PageHeader title={module.label} subtitle={module.description} />
      <Card className="flex flex-col items-center px-6 py-14 text-center">
        <span className="mb-4 inline-flex size-14 items-center justify-center rounded-2xl bg-cream text-bronze-deep">
          <Icon name={module.icon} size={28} />
        </span>
        <h2 className="text-2xl">{module.label} is being set up</h2>
        <p className="mt-2 max-w-md text-sm text-muted">
          The navigation, permissions and page layout for this module are ready. Its screens and workflows will be
          added once the requirements are confirmed.
        </p>
      </Card>
    </div>
  )
}
