export function BlobTeal({ className = '', size = 200 }) {
  return <div className={`blob blob-teal ${className}`} style={{ width: size, height: size }} />;
}

export function BlobBlue({ className = '', size = 160 }) {
  return <div className={`blob blob-blue ${className}`} style={{ width: size, height: size }} />;
}

export function BlobCoral({ className = '', size = 120 }) {
  return <div className={`blob blob-coral ${className}`} style={{ width: size, height: size }} />;
}

export function LeafShape({ color = 'teal', className = '', size = 60, rotate = 0 }) {
  const colorMap = {
    teal:  '#22d3ee',
    blue:  '#6375b8',
    coral: '#f5b740',
    green: '#34d399',
    navy:  '#1a235a',
  };
  return (
    <div
      className={`absolute ${className}`}
      style={{
        width: size,
        height: size,
        borderRadius: '0 50% 50% 50%',
        background: colorMap[color] || colorMap.teal,
        opacity: 0.5,
        transform: `rotate(${rotate}deg)`,
      }}
    />
  );
}

export function DotPattern({ className = '' }) {
  return (
    <div
      className={`absolute inset-0 pointer-events-none ${className}`}
      style={{
        backgroundImage: 'radial-gradient(rgba(8, 145, 178, 0.08) 1px, transparent 1px)',
        backgroundSize: '24px 24px',
      }}
    />
  );
}

export function CircleOutline({ className = '', size = 100 }) {
  return (
    <div
      className={`absolute rounded-full border-2 border-primary-200/40 ${className}`}
      style={{ width: size, height: size }}
    />
  );
}

export default { BlobTeal, BlobBlue, BlobCoral, LeafShape, DotPattern, CircleOutline };
