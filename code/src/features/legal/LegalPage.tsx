import operator from '@/legal/operator.json'
import { useEffect } from 'react'
import { Link, useNavigate } from 'react-router'
import { ChevronLeft, ICON } from '@/components/icons'
import { POLICY_UPDATED, PRIVACY_POLICY, REFUND_POLICY, SUPPORT_EMAIL, TERMS, type PolicyDoc } from '@/legal/policy'

const DOCS: Record<'privacy' | 'terms' | 'refunds', PolicyDoc> = { privacy: PRIVACY_POLICY, terms: TERMS, refunds: REFUND_POLICY }

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')

/** Small row of policy links for footers, sheets and forms. */
export function LegalLinks({ className }: { className?: string }) {
  return (
    <nav aria-label="Policies" className={className ?? 'flex flex-wrap justify-center gap-x-4 gap-y-1 text-[13px] font-bold text-pencil-gray'}>
      <Link to="/terms" className="underline">Terms</Link>
      <Link to="/privacy" className="underline">Privacy</Link>
      <Link to="/refunds" className="underline">Refund policy</Link>
    </nav>
  )
}

/** Readable policy page. Public: no account needed. */
export function LegalPage({ doc }: { doc: keyof typeof DOCS }) {
  const d = DOCS[doc]
  const navigate = useNavigate()
  useEffect(() => {
    document.title = `${d.title} · Window`
    window.scrollTo(0, 0)
    document.getElementById(window.location.hash.slice(1))?.scrollIntoView()
    return () => {
      document.title = 'Window'
    }
  }, [d.title])

  return (
    <div className="min-h-dvh bg-canvas pt-safe pb-safe">
      <a href="#policy" className="skip-link">Skip to content</a>
      <header className="mx-auto flex max-w-2xl items-center gap-3 px-4 py-4">
        <button type="button" onClick={() => (window.history.state?.idx > 0 ? navigate(-1) : navigate('/'))} className="flex h-11 w-11 items-center justify-center rounded border-2 border-line bg-white text-charcoal" aria-label="Go back">
          <ChevronLeft {...ICON} />
        </button>
        <span className="setup-sign">WINDOW</span>
        <a href={`mailto:${SUPPORT_EMAIL}`} className="ml-auto py-3 text-sm font-bold text-link underline">Email support</a>
      </header>
      <main id="policy" className="mx-auto max-w-2xl px-4 pb-10">
        <article className="rounded-xl border-2 border-faded-gray bg-white p-5 md:p-8">
          <p className="label">Last updated {POLICY_UPDATED}</p>
          <h1 className="mt-1 text-[32px] leading-[1.1] md:text-[40px]">{d.title}</h1>
          <p className="mt-3 text-[17px] leading-relaxed text-charcoal">{d.summary}</p>

          {operator.legalName && (
            <section className="mt-5 space-y-1 break-words text-sm" aria-label="Operator and complaints">
              <h2 className="text-lg">{operator.legalName}</h2>
              <p>{operator.officeAddress}</p>
              <p>Customer care · <a className="text-link underline" href={`tel:${operator.customerCarePhone}`}>{operator.customerCarePhone}</a> · <a className="text-link underline" href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a></p>
              <p>Grievance officer · {operator.grievanceOfficer}, {operator.grievanceDesignation}</p>
              <a className="text-link underline" href={`mailto:${operator.grievanceEmail}`}>{operator.grievanceEmail}</a>
            </section>
          )}

          {doc === 'privacy' && (
            <section className="mt-5 border-l-4 border-teal pl-4" aria-labelledby="delete-account">
              <h2 id="delete-account" className="text-lg">Delete your Window account</h2>
              <p className="mt-1 text-[15px] leading-relaxed">
                Use Profile → Delete my account or <a className="font-bold text-link underline" href={`mailto:${SUPPORT_EMAIL}?subject=Delete%20my%20Window%20account`}>email a deletion request</a> from your account address. We check your identity first. See <a href="#how-long-we-keep-it" className="font-bold text-link underline">what we keep and why</a>.
              </p>
            </section>
          )}

          <nav aria-label="On this page" className="mt-5 rounded-xl bg-canvas p-4">
            <p className="label mb-2">On this page</p>
            <ol className="list-decimal space-y-1 pl-5 text-[15px]">
              {d.sections.map((s) => (
                <li key={s.heading}><a href={`#${slug(s.heading)}`} className="text-link underline">{s.heading}</a></li>
              ))}
            </ol>
          </nav>

          {d.sections.map((s) => (
            <section key={s.heading} aria-labelledby={slug(s.heading)} className="mt-7">
              <h2 id={slug(s.heading)} className="scroll-mt-4 text-[22px] leading-tight">{s.heading}</h2>
              {s.paragraphs?.map((p, i) => <p key={i} className="mt-2 text-[16px] leading-relaxed text-charcoal">{p}</p>)}
              {s.bullets && (
                <ul className="mt-2 list-disc space-y-1.5 pl-5 text-[16px] leading-relaxed text-charcoal">
                  {s.bullets.map((b, i) => <li key={i}>{b}</li>)}
                </ul>
              )}
            </section>
          ))}

          <div className="mt-8 border-t-2 border-faded-gray pt-5 text-[15px] text-charcoal">
            <p>Questions? Use <Link to="/support" className="text-link underline">Help &amp; support</Link> in the app or write to <a href={`mailto:${SUPPORT_EMAIL}`} className="text-link underline">{SUPPORT_EMAIL}</a>.</p>
          </div>
        </article>
        <LegalLinks className="mt-5 flex flex-wrap justify-center gap-x-4 gap-y-1 text-[13px] font-bold text-pencil-gray" />
      </main>
    </div>
  )
}
