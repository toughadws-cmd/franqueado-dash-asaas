import { motion } from 'framer-motion';
import { useMemo } from 'react';

interface Star {
  id: number;
  x: number;
  y: number;
  size: number;
  opacity: number;
  duration: number;
  delay: number;
}

interface Cloud {
  id: number;
  x: string;
  y: string;
  width: string;
  height: string;
  blur: number;
  opacity: number;
  duration: number;
  delay: number;
  direction: number;
  borderRadius: string;
  color: string;
}

function Stars() {
  const stars = useMemo<Star[]>(() => {
    return Array.from({ length: 25 }, (_, i) => ({
      id: i,
      x: Math.random() * 100,
      y: Math.random() * 100,
      size: Math.random() * 2 + 0.5,
      opacity: Math.random() * 0.5 + 0.1,
      duration: Math.random() * 4 + 3,
      delay: Math.random() * 3,
    }));
  }, []);

  return (
    <div className="absolute inset-0 overflow-hidden">
      {stars.map((star) => (
        <motion.div
          key={star.id}
          className="absolute rounded-full"
          style={{
            left: `${star.x}%`,
            top: `${star.y}%`,
            width: star.size,
            height: star.size,
            background: `radial-gradient(circle, hsla(254, 60%, 85%, ${star.opacity}) 0%, transparent 70%)`,
          }}
          initial={{ opacity: 0 }}
          animate={{
            opacity: [0, star.opacity, star.opacity * 0.3, star.opacity, 0],
          }}
          transition={{
            duration: star.duration,
            delay: star.delay,
            repeat: Infinity,
            ease: "easeInOut",
          }}
        />
      ))}
    </div>
  );
}

function Clouds() {
  const clouds = useMemo<Cloud[]>(() => [
    {
      id: 1, x: '-10%', y: '15%', width: '45%', height: '200px',
      blur: 80, opacity: 0.15, duration: 25, delay: 0, direction: 1,
      borderRadius: '60% 40% 55% 45% / 50% 60% 40% 50%',
      color: 'hsla(254, 40%, 35%, 0.3)',
    },
    {
      id: 3, x: '15%', y: '55%', width: '55%', height: '220px',
      blur: 100, opacity: 0.18, duration: 22, delay: 5, direction: 1,
      borderRadius: '50% 50% 45% 55% / 45% 55% 50% 50%',
      color: 'hsla(254, 45%, 25%, 0.35)',
    },
    {
      id: 5, x: '-5%', y: '80%', width: '60%', height: '250px',
      blur: 110, opacity: 0.2, duration: 35, delay: 1, direction: 1,
      borderRadius: '40% 60% 50% 50% / 55% 45% 55% 45%',
      color: 'hsla(254, 45%, 20%, 0.3)',
    },
  ], []);

  return (
    <>
      {clouds.map((cloud) => (
        <motion.div
          key={cloud.id}
          className="absolute"
          style={{
            left: cloud.x,
            top: cloud.y,
            width: cloud.width,
            height: cloud.height,
            background: cloud.color,
            borderRadius: cloud.borderRadius,
            filter: `blur(${cloud.blur}px)`,
            willChange: 'opacity',
          }}
          initial={{ opacity: 0 }}
          animate={{
            opacity: [0, cloud.opacity, cloud.opacity * 0.6, cloud.opacity],
          }}
          transition={{
            duration: cloud.duration,
            delay: cloud.delay,
            repeat: Infinity,
            ease: "easeInOut",
          }}
        />
      ))}
    </>
  );
}

export function RayBackground() {
  return (
    <div className="absolute inset-0 w-full h-full overflow-hidden pointer-events-none select-none">
      {/* Base background */}
      <div
        className="absolute inset-0"
        style={{
          background: 'linear-gradient(180deg, hsl(254, 55%, 4%) 0%, hsl(254, 50%, 8%) 40%, hsl(254, 45%, 6%) 100%)',
        }}
      />

      {/* Stars */}
      <Stars />

      {/* Cloud layers */}
      <Clouds />

      {/* Bottom glow */}
      <motion.div
        className="absolute bottom-0 left-1/2 -translate-x-1/2 w-[120%] h-[40%]"
        style={{
          background: 'radial-gradient(ellipse at center bottom, hsla(254, 60%, 35%, 0.4) 0%, hsla(254, 50%, 20%, 0.15) 40%, transparent 70%)',
        }}
        initial={{ opacity: 0 }}
        animate={{ opacity: [0.6, 1, 0.6] }}
        transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }}
      />

      {/* Top subtle glow */}
      <div
        className="absolute top-0 left-1/2 -translate-x-1/2 w-[80%] h-[30%]"
        style={{
          background: 'radial-gradient(ellipse at center top, hsla(254, 50%, 30%, 0.2) 0%, transparent 60%)',
        }}
      />
    </div>
  );
}
