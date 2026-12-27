export function ProgressRing({
  done,
  total,
  size = 56,
  tone = "pine",
}: {
  done: number;
  total: number;
  size?: number;
  tone?: "pine" | "mint";
}) {
  const pct = total === 0 ? 0 : Math.round((done / total) * 100);
  const stroke = 5;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const dash = (pct / 100) * circumference;
  const track = tone === "mint" ? "rgba(138,237,160,0.25)" : "var(--color-line)";
  const fill = tone === "mint" ? "#8AEDA0" : "var(--color-pine)";

  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={`${pct}% bought`}>
      <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke={track} strokeWidth={stroke} />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        fill="none"
        stroke={fill}
        strokeWidth={stroke}
        strokeLinecap="round"
        strokeDasharray={`${dash} ${circumference}`}
        transform={`rotate(-90 ${size / 2} ${size / 2})`}
        style={{ transition: "stroke-dasharray 420ms cubic-bezier(.2,.8,.2,1)" }}
      />
      <text
        x="50%"
        y="52%"
        textAnchor="middle"
        dominantBaseline="middle"
        fontSize={size * 0.26}
        fill={tone === "mint" ? "#8AEDA0" : "var(--color-ink)"}
        fontFamily="var(--font-mono)"
      >
        {pct}%
      </text>
    </svg>
  );
}
