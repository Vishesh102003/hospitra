import { Link } from 'react-router-dom';
import { FilledIcon } from './FilledIcon';

// Doctor card for the Home "Popular Doctors" row — circular photo (or a
// stethoscope icon when the doctor has no photo) beside the name/specialty,
// mirroring the layout of its loading skeleton (DoctorCardSkeleton).
export default function DoctorCard({ doctor }) {
  return (
    <Link to={`/providers/${doctor.providerId}`} className="hp-doc-card block">
      <div className="hp-doc-top">
        <div className="hp-doc-avatar">
          {doctor.photo
            ? <img src={doctor.photo} alt={doctor.name} loading="lazy" />
            : <FilledIcon name="stethoscope" className="h-8 w-8" />}
        </div>
        <div className="min-w-0">
          <h3 className="hp-doc-name">{doctor.name}</h3>
          <p className="hp-doc-spec">{doctor.specialty || 'Specialist'}</p>
        </div>
      </div>

      <div className="hp-doc-body">
        {doctor.experience && (
          <p className="hp-doc-meta"><FilledIcon name="star" className="h-3.5 w-3.5 text-amber-500" /> {doctor.experience} experience</p>
        )}
        {doctor.providerName && (
          <p className="hp-doc-meta"><FilledIcon name="hospital" className="h-3.5 w-3.5 text-primary-400" /> {doctor.providerName}</p>
        )}
      </div>

      <div className="hp-doc-foot">
        <span className="hp-doc-fee">
          {doctor.fee != null ? `₹${Number(doctor.fee).toLocaleString('en-IN')}` : 'Consult'}
          <small>Consultation fee</small>
        </span>
        <span className="hp-doc-book">
          Book now
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M13 5l7 7-7 7" /></svg>
        </span>
      </div>
    </Link>
  );
}
