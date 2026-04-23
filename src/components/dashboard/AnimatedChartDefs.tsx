interface AnimatedChartDefsProps {
  gradients: Array<{
    id: string;
    start: string;
    end: string;
    glow: string;
  }>;
}

export function AnimatedChartDefs({ gradients }: AnimatedChartDefsProps) {
  return (
    <defs>
      {gradients.map((gradient) => (
        <linearGradient
          key={gradient.id}
          id={gradient.id}
          x1="0%"
          y1="0%"
          x2="100%"
          y2="0%"
        >
          <stop offset="0%" stopColor={gradient.start}>
            <animate attributeName="offset" values="-0.2;0.1;-0.2" dur="7s" repeatCount="indefinite" />
          </stop>
          <stop offset="45%" stopColor={gradient.glow} stopOpacity="0.95">
            <animate attributeName="offset" values="0.2;0.8;0.2" dur="7s" repeatCount="indefinite" />
          </stop>
          <stop offset="100%" stopColor={gradient.end}>
            <animate attributeName="offset" values="1;1.2;1" dur="7s" repeatCount="indefinite" />
          </stop>
        </linearGradient>
      ))}
    </defs>
  );
}
