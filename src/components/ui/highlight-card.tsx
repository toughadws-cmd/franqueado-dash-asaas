"use client";

import { FC, ReactNode } from "react";
import { cn } from "@/lib/utils";

interface HighlightCardProps {
  title: string;
  description: string;
  icon?: ReactNode;
  onClick?: () => void;
  className?: string;
  extra?: ReactNode;
}

const HighlightCard: FC<HighlightCardProps> = ({ title, description, icon, onClick, className, extra }) => {
  return (
    <div
      onClick={onClick}
      className={cn(
        "group relative cursor-pointer rounded-2xl p-[1px] transition-all duration-300 hover:-translate-y-1",
        className
      )}
    >
      {/* Animated spinning border */}
      <div className="absolute inset-0 overflow-hidden rounded-2xl">
        <div className="highlight-card-border absolute inset-[-100%] bg-[conic-gradient(from_0deg,transparent_0_340deg,hsl(var(--primary))_360deg)] opacity-0 transition-opacity duration-500 group-hover:opacity-100" />
      </div>

      {/* Subtle static border */}
      <div className="absolute inset-0 rounded-2xl border border-border/60 transition-colors group-hover:border-transparent" />

      {/* Card content */}
      <div className="relative z-10 flex flex-col gap-4 rounded-2xl bg-card p-6 backdrop-blur-xl">
        {/* Hover glow */}
        <div className="absolute inset-0 rounded-2xl bg-gradient-to-br from-primary/[0.03] to-transparent opacity-0 transition-opacity duration-500 group-hover:opacity-100" />

        {/* Decorative dots top-right */}
        <div className="absolute right-4 top-4 flex gap-1 opacity-30">
          <div className="h-1 w-1 rounded-full bg-muted-foreground" />
          <div className="h-1 w-1 rounded-full bg-muted-foreground" />
          <div className="h-1 w-1 rounded-full bg-muted-foreground" />
        </div>

        {/* Icon */}
        {icon && (
          <div className="relative" style={{ perspective: "600px" }}>
            <div className="metallic-icon-3d flex h-14 w-14 items-center justify-center rounded-xl text-white transition-all duration-300 group-hover:scale-110 group-hover:[transform:rotateY(10deg)]">
              <span className="relative z-10 drop-shadow-[0_1px_2px_rgba(0,0,0,0.3)]">{icon}</span>
            </div>
          </div>
        )}

        {/* Title */}
        <h3 className="relative text-lg font-bold text-foreground">
          {title}
        </h3>

        {/* Description */}
        <p className="relative text-sm leading-relaxed text-muted-foreground">
          {description}
        </p>

        {/* Extra content */}
        {extra && <div className="relative">{extra}</div>}

        {/* Bottom decorative line */}
        <div className="relative mt-auto flex items-center gap-2 pt-2">
          <div className="h-[2px] w-8 rounded-full bg-primary/40 transition-all duration-300 group-hover:w-12 group-hover:bg-primary" />
          <div className="h-[2px] w-2 rounded-full bg-primary/20" />
          <div className="h-[2px] w-1 rounded-full bg-primary/10" />
        </div>
      </div>
    </div>
  );
};

export default HighlightCard;
