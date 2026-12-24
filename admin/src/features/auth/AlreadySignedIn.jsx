import Button from '../../components/ui/Button'
import { useLanguage } from '../../i18n/languageContext'
import LoginShell from './LoginShell'

/** Opening another portal's login while signed in: carry on, or change account (shared computers). */
export default function AlreadySignedIn({ target, current, user, onContinue, onSwitch }) {
  const { t } = useLanguage()
  return (
    <LoginShell portal={target}>
      <h1 className="text-4xl leading-tight">{t('login.already')}</h1>
      <p className="mt-3 text-base text-muted">{t('login.alreadyText', { name: user.name, portal: t(`portal.${current}`) })}</p>
      <div className="mt-7 space-y-3">
        <Button className="min-h-13! w-full text-base!" onClick={onContinue}>
          {t('login.continue', { name: user.name })}
        </Button>
        <Button variant="outline" icon="logout" className="min-h-13! w-full text-base!" onClick={onSwitch}>
          {t('login.switch')}
        </Button>
      </div>
    </LoginShell>
  )
}
