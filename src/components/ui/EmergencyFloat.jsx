import { Link } from 'react-router-dom';

export default function EmergencyFloat() {
  return (
    <Link
      to="/sos"
      className="fixed bottom-6 right-6 z-40 rounded-full bg-rose-600 px-6 py-3 font-semibold text-white shadow-lg shadow-rose-900/20 hover:bg-rose-700"
    >
      Ambulance
    </Link>
  );
}
