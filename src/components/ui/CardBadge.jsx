import { useState } from 'react';
import { FilledIcon } from './FilledIcon';

// Circular badge for the unified card. Shows a real photo (provider logo /
// doctor photo) when available, falling back to the category icon if there's
// no photo or the image fails to load.
export default function CardBadge({ photo, icon }) {
  const [broken, setBroken] = useState(false);
  return (
    <div className="hp-pk-badge" aria-hidden="true">
      {photo && !broken
        ? <img src={photo} alt="" onError={() => setBroken(true)} />
        : <FilledIcon name={icon} className="h-6 w-6" />}
    </div>
  );
}
