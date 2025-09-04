import { motion } from "framer-motion"
import { cn } from "@/lib/utils"

interface AliceLogoProps {
  size?: "sm" | "md" | "lg" | "xl"
  showText?: boolean
  animated?: boolean
  className?: string
}

export function AliceLogo({ 
  size = "md", 
  showText = true, 
  animated = true,
  className 
}: AliceLogoProps) {
  const sizeClasses = {
    sm: "w-8 h-8",
    md: "w-12 h-12", 
    lg: "w-16 h-16",
    xl: "w-24 h-24"
  }
  
  const textSizeClasses = {
    sm: "text-lg",
    md: "text-2xl",
    lg: "text-3xl", 
    xl: "text-4xl"
  }

  const LogoComponent = animated ? motion.div : "div"
  const TextComponent = animated ? motion.div : "div"

  return (
    <div className={cn("flex items-center gap-3", className)}>
      {/* AA Logo - Inspired by the image */}
      <LogoComponent
        className={cn(
          "relative flex items-center justify-center rounded-full",
          "bg-gradient-to-br from-alice-primary via-alice-secondary to-alice-accent",
          "shadow-lg",
          sizeClasses[size]
        )}
        {...(animated && {
          initial: { scale: 0, rotate: -180 },
          animate: { scale: 1, rotate: 0 },
          transition: { 
            type: "spring", 
            stiffness: 260, 
            damping: 20,
            delay: 0.1
          },
          whileHover: { 
            scale: 1.1, 
            rotate: 5,
            boxShadow: "0 0 30px rgba(0, 255, 255, 0.6)"
          }
        })}
        style={{
          boxShadow: animated 
            ? "0 0 20px rgba(0, 255, 255, 0.4), inset 0 0 20px rgba(255, 255, 255, 0.1)"
            : "0 4px 15px rgba(0, 255, 255, 0.3)"
        }}
      >
        {/* Inner circuit pattern background */}
        <div 
          className="absolute inset-0 rounded-full opacity-30"
          style={{
            background: `
              radial-gradient(circle at 30% 30%, transparent 20%, rgba(0, 255, 255, 0.1) 21%, transparent 22%),
              radial-gradient(circle at 70% 70%, transparent 20%, rgba(0, 255, 255, 0.1) 21%, transparent 22%),
              linear-gradient(45deg, transparent 40%, rgba(0, 255, 255, 0.1) 41%, rgba(0, 255, 255, 0.1) 59%, transparent 60%),
              linear-gradient(-45deg, transparent 40%, rgba(0, 255, 255, 0.1) 41%, rgba(0, 255, 255, 0.1) 59%, transparent 60%)
            `
          }}
        />
        
        {/* AA Text */}
        <div 
          className={cn(
            "font-bold text-alice-dark-bg z-10 select-none",
            size === "sm" ? "text-xs" : size === "md" ? "text-sm" : size === "lg" ? "text-lg" : "text-xl"
          )}
          style={{
            textShadow: "0 1px 3px rgba(0, 0, 0, 0.3)",
            fontFamily: "'Inter', sans-serif",
            letterSpacing: "-0.05em"
          }}
        >
          AA
        </div>
        
        {/* Animated glow effect */}
        {animated && (
          <motion.div
            className="absolute inset-0 rounded-full border-2 border-alice-primary opacity-60"
            animate={{
              scale: [1, 1.2, 1],
              opacity: [0.6, 0.2, 0.6],
            }}
            transition={{
              duration: 2,
              repeat: Infinity,
              ease: "easeInOut"
            }}
          />
        )}
      </LogoComponent>

      {/* ALICE AI Text */}
      {showText && (
        <TextComponent
          className="flex flex-col"
          {...(animated && {
            initial: { opacity: 0, x: -20 },
            animate: { opacity: 1, x: 0 },
            transition: { delay: 0.3, duration: 0.5 }
          })}
        >
          <div 
            className={cn(
              "alice-brand font-bold leading-none tracking-tight",
              textSizeClasses[size]
            )}
            style={{
              background: "linear-gradient(135deg, #00ffff 0%, #4dd0e1 50%, #26c6da 100%)",
              WebkitBackgroundClip: "text",
              WebkitTextFillColor: "transparent",
              backgroundClip: "text",
              filter: "drop-shadow(0 0 8px rgba(0, 255, 255, 0.3))"
            }}
          >
            ALICE AI
          </div>
          <div 
            className={cn(
              "text-alice-metal text-xs uppercase tracking-wider font-medium",
              size === "sm" && "text-[10px]",
              size === "lg" && "text-sm",
              size === "xl" && "text-base"
            )}
          >
            DESKTOP APP
          </div>
        </TextComponent>
      )}
    </div>
  )
}

// Circuit Background Pattern Component
export function CircuitBackground({ className }: { className?: string }) {
  return (
    <div className={cn("absolute inset-0 overflow-hidden pointer-events-none", className)}>
      <svg
        className="absolute inset-0 w-full h-full opacity-10"
        viewBox="0 0 1000 1000"
        xmlns="http://www.w3.org/2000/svg"
      >
        {/* Circuit lines inspired by the logo */}
        <defs>
          <pattern id="circuit" x="0" y="0" width="100" height="100" patternUnits="userSpaceOnUse">
            <path
              d="M20 20L80 20M50 20L50 80M20 80L80 80"
              stroke="currentColor"
              strokeWidth="0.5"
              fill="none"
              opacity="0.3"
            />
            <circle cx="20" cy="20" r="2" fill="currentColor" opacity="0.5" />
            <circle cx="80" cy="20" r="2" fill="currentColor" opacity="0.5" />
            <circle cx="50" cy="80" r="2" fill="currentColor" opacity="0.5" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#circuit)" />
        
        {/* Animated flowing lines */}
        <motion.path
          d="M0 100L200 100L200 300L400 300L400 100L600 100"
          stroke="#00ffff"
          strokeWidth="1"
          fill="none"
          opacity="0.2"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 3, repeat: Infinity, ease: "linear" }}
        />
        <motion.path
          d="M1000 200L800 200L800 400L600 400L600 600L400 600"
          stroke="#26c6da"
          strokeWidth="1"
          fill="none"
          opacity="0.2"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 4, repeat: Infinity, ease: "linear", delay: 1 }}
        />
      </svg>
    </div>
  )
}