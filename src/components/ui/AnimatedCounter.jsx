import { useCountUp } from 'react-countup';
import { useInView } from 'react-intersection-observer';
import { useEffect, useMemo, useRef } from 'react';

export default function AnimatedCounter({ value, duration = 2.2, className = '', delay = 0 }) {
  const parsed = useMemo(() => parseMetric(value), [value]);

  if (!parsed) {
    return <StaticText value={value} className={className} />;
  }

  // No key={value}: remounting on every value change would replay the count-up
  // from 0 (visibly resetting polled dashboard KPIs); update() animates to the
  // new number instead.
  return (
    <NumericCounter
      parsed={parsed}
      duration={duration}
      delay={delay}
      className={className}
    />
  );
}

function StaticText({ value, className }) {
  const [ref] = useInView({ threshold: 0.3, triggerOnce: false });
  return <span ref={ref} className={`whitespace-nowrap ${className}`}>{value}</span>;
}

function NumericCounter({ parsed, duration, delay, className }) {
  const { prefix, number, suffix, decimals } = parsed;
  const numRef = useRef(null);
  const [wrapRef, inView] = useInView({ threshold: 0.3, triggerOnce: false });

  const { start, reset, update } = useCountUp({
    ref: numRef,
    start: 0,
    end: number,
    duration,
    delay,
    decimals,
    separator: ',',
    useEasing: true,
    startOnMount: false,
  });

  useEffect(() => {
    if (inView) {
      reset();
      start();
    } else {
      reset();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inView]);

  useEffect(() => {
    update(number);
  }, [number, update]);

  return (
    <span ref={wrapRef} className={className}>
      {prefix}
      <span ref={numRef}>0</span>
      {suffix}
    </span>
  );
}

function parseMetric(str) {
  if (!str) return null;
  const s = String(str).trim();
  if (s === '24/7' || s === 'N/A') return null;
  if (/^[^\d]*?[\d,.]+\s*[-–]\s*[\d,.]+/.test(s)) return null;

  const match = s.match(/^([^\d]*?)([\d,.]+)(.*)$/);
  if (!match) return null;
  const num = parseFloat(match[2].replace(/,/g, ''));
  if (isNaN(num)) return null;
  const decMatch = match[2].match(/\.(\d+)/);
  return {
    prefix: match[1],
    number: num,
    suffix: match[3],
    decimals: decMatch ? decMatch[1].length : 0,
  };
}
