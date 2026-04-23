import { Link } from 'react-router-dom';
import { ArrowLeftIcon } from '@heroicons/react/24/solid';
import Seo from '../components/ui/Seo';

export default function NotFound() {
  return (
    <>
      <Seo title="Page Not Found" path="/404" />
      <section className="page-hero pt-40 pb-32 min-h-[80vh] flex items-center">
        <div className="max-w-6xl mx-auto px-6 lg:px-8 text-center">
          <p className="section-eyebrow justify-center">Error 404</p>
          <h1 className="mt-6 text-6xl sm:text-7xl font-display font-bold text-slate-900">
            Page not found
          </h1>
          <p className="mt-6 text-slate-600 max-w-lg mx-auto">
            The page you're looking for doesn't exist or has been moved. Let's get you back on track.
          </p>
          <div className="mt-10 flex flex-wrap gap-3 justify-center">
            <Link to="/" className="btn-primary">
              <ArrowLeftIcon className="w-4 h-4" />
              Back to Home
            </Link>
            <Link to="/services" className="btn-outline">Browse Services</Link>
          </div>
        </div>
      </section>
    </>
  );
}
