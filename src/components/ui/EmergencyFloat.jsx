import { Link } from 'react-router-dom';

export default function EmergencyFloat() {
  return (
    <Link
      to="/sos"
      className="fixed bottom-6 right-6 z-40 rounded-full bg-rose-600 px-6 py-3 font-semibold text-white ring-2 ring-white/70 shadow-[0_8px_32px_rgba(225,29,72,0.35)] transition-transform hover:bg-rose-700 hover:scale-[1.03] active:scale-95"
    >
      Ambulance
    </Link>
  );
}
