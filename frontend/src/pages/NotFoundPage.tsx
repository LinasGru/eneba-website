import { Link } from 'react-router'
import { useI18n } from '../lib/useI18n'

export function NotFoundPage() {
  const { t } = useI18n()
  return (
    <section className="py-16 text-center">
      <h1 className="text-4xl font-bold">404</h1>
      <p className="mt-2 text-muted">{t('notFound.text')}</p>
      <Link to="/store" className="btn-outline mt-6">
        {t('product.browse')}
      </Link>
    </section>
  )
}
