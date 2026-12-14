import Button from '../../components/ui/Button'
import EmptyState from '../../components/ui/EmptyState'

export default function NotFoundPage() {
  return (
    <div className="flex flex-col items-center py-16">
      <EmptyState icon="info" title="Page not found" message="The page you opened does not exist or has moved." />
      <Button to="/" variant="outline" icon="home">
        Back to dashboard
      </Button>
    </div>
  )
}
