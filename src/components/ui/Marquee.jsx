export function Marquee({ children, reverse = false, speed = 35, className = '' }) {
  return (
    <div className={`marquee-container ${className}`}>
      <div
        className="marquee-track"
        style={{
          animation: `marquee ${speed}s linear infinite ${reverse ? 'reverse' : ''}`,
        }}
      >
        {children}
        {children}
      </div>
    </div>
  );
}

export default Marquee;
