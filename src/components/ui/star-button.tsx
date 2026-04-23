"use client";

import React, { useRef, useEffect, ReactNode } from "react";
import { cn } from "@/lib/utils";

interface StarBackgroundProps {
  color?: string;
}

function StarBackground({ color = "#1488fc" }: StarBackgroundProps) {
  return (
    <svg
      className="pointer-events-none absolute inset-0 h-full w-full"
      width="100%"
      height="100%"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <pattern
          id="star-pattern"
          width="40"
          height="40"
          patternUnits="userSpaceOnUse"
        >
          <circle cx="1" cy="1" r="1" fill={color} opacity="0.3" />
          <circle cx="20" cy="20" r="0.5" fill={color} opacity="0.2" />
        </pattern>
        <mask id="star-fade">
          <radialGradient id="star-gradient" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="white" stopOpacity="1" />
            <stop offset="100%" stopColor="white" stopOpacity="0" />
          </radialGradient>
          <rect width="100%" height="100%" fill="url(#star-gradient)" />
        </mask>
      </defs>
      <rect
        width="100%"
        height="100%"
        fill="url(#star-pattern)"
        mask="url(#star-fade)"
      />
    </svg>
  );
}

interface StarButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  children: ReactNode;
  lightWidth?: number;
  duration?: number;
  lightColor?: string;
  backgroundColor?: string;
  borderWidth?: number;
  className?: string;
}

export function StarButton({
  children,
  lightWidth = 110,
  duration = 3,
  lightColor = "#1488fc",
  backgroundColor = "#1488fc",
  borderWidth = 2,
  className,
  ...props
}: StarButtonProps) {
  const pathRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (pathRef.current) {
      const div = pathRef.current;
      div.style.setProperty(
        "--path",
        `path('M 0 0 H ${div.offsetWidth} V ${div.offsetHeight} H 0 V 0')`
      );
    }
  }, []);

  return (
    <button
      className={cn(
        "relative cursor-pointer overflow-hidden rounded-lg p-px",
        "transition-all duration-300 hover:scale-[1.02]",
        className
      )}
      style={{
        ["--duration" as string]: duration,
        ["--light-width" as string]: `${lightWidth}px`,
        ["--light-color" as string]: lightColor,
        ["--bg-color" as string]: backgroundColor,
      }}
      {...props}
    >
      {/* Star background */}
      <StarBackground color={lightColor} />

      {/* Animated light */}
      <div
        ref={pathRef}
        className="star-btn-light pointer-events-none absolute inset-0"
      >
        <div
          className="absolute h-full"
          style={{
            width: `${lightWidth}px`,
            background: `linear-gradient(90deg, transparent, ${lightColor}, transparent)`,
            boxShadow: `0 0 20px ${lightColor}, 0 0 40px ${lightColor}`,
          }}
        />
      </div>

      {/* Border with glow */}
      <div
        className="pointer-events-none absolute inset-0 rounded-lg"
        style={{
          border: `${borderWidth}px solid transparent`,
          backgroundImage: `linear-gradient(${backgroundColor}22, ${backgroundColor}22), linear-gradient(90deg, ${lightColor}66, ${lightColor}22, ${lightColor}66)`,
          backgroundOrigin: "border-box",
          backgroundClip: "padding-box, border-box",
        }}
      />

      {/* Content */}
      <div
        className="relative z-10 flex h-full w-full items-center justify-center rounded-lg px-6 py-3 font-medium text-white"
        style={{
          backgroundColor,
          boxShadow: `0 0 20px ${lightColor}40, inset 0 1px 0 ${lightColor}30`,
        }}
      >
        {children}
      </div>
    </button>
  );
}
