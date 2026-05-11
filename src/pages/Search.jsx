import { Navigate, useLocation } from 'react-router-dom';

// /search has historically been a static mockup. Forward all incoming traffic
// (including any query params) to the real search-and-discovery engine on
// /services so users always land on a live, backend-wired page.
export default function Search() {
  const { search, hash } = useLocation();
  return <Navigate to={`/services${search}${hash}`} replace />;
}
