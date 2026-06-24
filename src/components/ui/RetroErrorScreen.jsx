import { Link } from 'react-router-dom';

export function RetroTvIllustration({ label = '404' }) {
  return (
    <div className="not-found-tv-wrapper" aria-hidden="true">
      <div className="not-found-tv-shadow-text">
        <span>{label[0] || '4'}</span>
        <span>{label[1] || '0'}</span>
        <span>{label[2] || '4'}</span>
      </div>
      <div className="not-found-tv-main">
        <div className="not-found-tv-antenna">
          <div className="not-found-tv-antenna-shadow" />
          <div className="not-found-tv-a1" />
          <div className="not-found-tv-a1d" />
          <div className="not-found-tv-a2" />
          <div className="not-found-tv-a2d" />
        </div>
        <div className="not-found-tv-set">
          <div className="not-found-tv-display">
            <div className="not-found-tv-screen-out">
              <div className="not-found-tv-screen-static">
                <span className="not-found-tv-badge">{label}</span>
              </div>
              <div className="not-found-tv-screen-bars" />
            </div>
          </div>
          <div className="not-found-tv-panel">
            <div className="not-found-tv-lines">
              <span />
              <span />
              <span />
            </div>
            <div className="not-found-tv-buttons">
              <span><i /></span>
              <span />
            </div>
            <div className="not-found-tv-speakers">
              <div><span /><span /><span /></div>
              <i />
              <i />
              <i />
            </div>
          </div>
        </div>
        <div className="not-found-tv-base">
          <span />
          <span />
          <i />
        </div>
      </div>
    </div>
  );
}

export default function RetroErrorScreen({
  code = '404',
  title = 'Page Not Found',
  message = 'The page you are looking for might have been removed, renamed, or is temporarily unavailable.',
  actionLabel = 'Return to Home',
  actionTo = '/',
  onReset,
}) {
  const actionClass = 'inline-flex min-h-11 items-center justify-center rounded-full bg-primary-700 px-6 py-3 text-sm font-bold text-white shadow-lg shadow-primary-200 transition-colors hover:bg-primary-800';

  return (
    <section className="min-h-screen overflow-hidden bg-[#f7fafc] px-6 pb-14 pt-28 text-center">
      <div className="mx-auto flex max-w-4xl flex-col items-center">
        <RetroTvIllustration label={code} />
        <div className="relative z-10 -mt-4 max-w-xl">
          <p className="text-xs font-bold uppercase tracking-[0.28em] text-primary-700">Signal interrupted</p>
          <h1 className="mt-3 text-3xl font-black text-slate-950 sm:text-4xl">{title}</h1>
          <p className="mx-auto mt-3 max-w-md text-sm font-medium leading-6 text-slate-600">{message}</p>
          <div className="mt-7">
            {onReset ? (
              <button type="button" onClick={onReset} className={actionClass}>
                {actionLabel}
              </button>
            ) : (
              <Link to={actionTo} className={actionClass}>
                {actionLabel}
              </Link>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
