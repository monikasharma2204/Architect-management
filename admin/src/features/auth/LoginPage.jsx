import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { TextField } from '../../components/form/Field'
import Icon from '../../components/icons/Icon'
import Alert from '../../components/ui/Alert'
import Button from '../../components/ui/Button'
import { env } from '../../config/env'
import { PORTAL_LABELS, PORTALS, getPortal, portalFromPath } from '../../config/portals'
import { useLocalStorage } from '../../hooks/useLocalStorage'
import { useLanguage } from '../../i18n/languageContext'
import { errorText } from '../../i18n/strings'
import { signIn } from '../../services/session.service'
import LoginShell from './LoginShell'

/**
 * Sign-in for the five portals: /login/<portal>. Every one uses the same accounts and the same Server
 * check (user name and password); the Server refuses an account on a login it does not belong to.
 * On any other address (an expired session) the last login used on this device is shown.
 */
export default function LoginPage({ onSignedIn }) {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const { t } = useLanguage()
  const [portalSeen, setPortalSeen] = useLocalStorage('app.portal', 'admin')
  const portal = portalFromPath(pathname) ?? getPortal(portalSeen)
  const name = t(`portal.${portal.key}`)

  const [error, setError] = useState(null)
  const [otherPortals, setOtherPortals] = useState([])
  const [submitting, setSubmitting] = useState(false)
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    document.title = `${PORTAL_LABELS[portal.key]} Login | Aditya Constructions`
    setPortalSeen(portal.key)
  }, [portal.key, setPortalSeen])

  const onSubmit = async (event) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const identifier = String(form.get('identifier')).trim()
    const password = String(form.get('password'))
    setOtherPortals([])
    if (!identifier || !password) return setError(t('login.missing'))
    setSubmitting(true)
    setError(null)
    try {
      await signIn({ identifier, password, portal: portal.key })
      onSignedIn()
    } catch (err) {
      if (err.code === 'WRONG_PORTAL') {
        setOtherPortals(err.details?.portals ?? [])
        setError(t('login.wrongPortal'))
      } else {
        setError(err.code === 'UNAUTHORIZED' ? t('login.wrong') : errorText(err, t))
      }
      setSubmitting(false)
    }
  }

  const reset = () => {
    setError(null)
    setOtherPortals([])
  }
  const open = (key) => {
    reset()
    navigate(`/login/${getPortal(key).slug}`)
  }

  return (
    <LoginShell portal={portal}>
      <p className="text-sm font-semibold uppercase tracking-[0.14em] text-bronze-deep">{t('portal.name', { portal: name })}</p>
      <h1 className="mt-2 text-4xl leading-tight">{t('login.title', { portal: name })}</h1>
      <p className="mt-2 text-base text-muted">{t('login.subtitle')}</p>

      <form onSubmit={onSubmit} className="mt-7 space-y-5" noValidate>
        <TextField label={t('login.identifier')} name="identifier" autoComplete="username" autoCapitalize="none" spellCheck={false} required inputClassName="min-h-13! text-base!" />
        <div>
          <TextField label={t('login.password')} name="password" type={visible ? 'text' : 'password'} autoComplete="current-password" required inputClassName="min-h-13! text-base!" />
          <button type="button" aria-pressed={visible} onClick={() => setVisible((v) => !v)} className="mt-1 inline-flex min-h-11 items-center gap-2 text-sm font-medium text-bronze-deep hover:text-chocolate">
            <Icon name="eye" size={18} /> {visible ? t('login.hide') : t('login.show')}
          </button>
        </div>
        <Alert className="text-base!">{error}</Alert>
        {otherPortals.map((key) => (
          <Button key={key} variant="outline" icon="arrow-right" className="w-full text-base!" onClick={() => open(key)}>
            {t('login.open', { portal: t(`portal.${key}`) })}
          </Button>
        ))}
        <Button type="submit" className="min-h-13! w-full text-base!" disabled={submitting}>
          {submitting ? t('login.busy') : t('login.submit')}
        </Button>
      </form>
      <p className="mt-4 text-sm text-muted">{t('login.forgot')}</p>

      <nav aria-label={t('login.other')} className="mt-7 border-t border-line pt-5">
        <p className="text-sm text-muted">{t('login.other')}</p>
        <ul className="mt-2 flex flex-wrap gap-2">
          {PORTALS.filter((p) => p.key !== portal.key).map((p) => (
            <li key={p.key}>
              <Link to={`/login/${p.slug}`} onClick={reset} className="inline-flex min-h-11 items-center rounded-full border border-line-strong bg-white px-4 text-sm font-medium text-chocolate hover:border-chocolate hover:bg-cream/60">
                {t(`portal.${p.key}`)}
              </Link>
            </li>
          ))}
        </ul>
        {env.websiteUrl && (
          <a href={env.websiteUrl} className="mt-4 inline-flex min-h-11 items-center text-sm text-muted underline-offset-4 hover:text-chocolate hover:underline">
            {t('login.website')}
          </a>
        )}
      </nav>
    </LoginShell>
  )
}
