/**
 * Design System Tokens
 * Centralized design system with consistent spacing, typography, colors, and animations
 */

export const designTokens: any = {
  // Color System
  colors: {
    // Brand Colors
    brand: {
      primary: 'hsl(217, 91%, 60%)',
      secondary: 'hsl(162, 63%, 41%)',
      accent: 'hsl(280, 100%, 70%)',
      gradient: {
        primary: 'linear-gradient(135deg, hsl(217 91% 60%) 0%, hsl(162 63% 41%) 100%)',
        secondary: 'linear-gradient(135deg, hsl(280 100% 70%) 0%, hsl(217 91% 60%) 100%)',
        accent: 'linear-gradient(135deg, hsl(162 63% 41%) 0%, hsl(280 100% 70%) 100%)',
      }
    },
    
    // Semantic Colors
    semantic: {
      success: 'hsl(142, 69%, 58%)',
      warning: 'hsl(45, 93%, 58%)',
      error: 'hsl(0, 84%, 60%)',
      info: 'hsl(199, 89%, 48%)',
    },
    
    // Neutral Colors
    neutral: {
      50: 'hsl(210, 11%, 95%)',
      100: 'hsl(210, 11%, 90%)',
      200: 'hsl(210, 11%, 85%)',
      300: 'hsl(210, 11%, 75%)',
      400: 'hsl(210, 11%, 65%)',
      500: 'hsl(210, 11%, 45%)',
      600: 'hsl(210, 11%, 35%)',
      700: 'hsl(210, 11%, 25%)',
      800: 'hsl(210, 11%, 18%)',
      900: 'hsl(210, 11%, 15%)',
      950: 'hsl(210, 11%, 10%)',
    }
  },

  // Typography System
  typography: {
    fontFamilies: {
      sans: ['Inter', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'sans-serif'],
      mono: ['JetBrains Mono', 'Fira Code', 'Source Code Pro', 'monospace'],
      display: ['Inter', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'sans-serif'],
    },
    
    fontSizes: {
      xs: '0.75rem',      // 12px
      sm: '0.875rem',     // 14px
      base: '1rem',       // 16px
      lg: '1.125rem',     // 18px
      xl: '1.25rem',      // 20px
      '2xl': '1.5rem',    // 24px
      '3xl': '1.875rem',  // 30px
      '4xl': '2.25rem',   // 36px
      '5xl': '3rem',      // 48px
      '6xl': '3.75rem',   // 60px
    },
    
    fontWeights: {
      light: 300,
      normal: 400,
      medium: 500,
      semibold: 600,
      bold: 700,
      extrabold: 800,
    },
    
    lineHeights: {
      none: 1,
      tight: 1.25,
      snug: 1.375,
      normal: 1.5,
      relaxed: 1.625,
      loose: 2,
    },
    
    letterSpacing: {
      tighter: '-0.05em',
      tight: '-0.025em',
      normal: '0em',
      wide: '0.025em',
      wider: '0.05em',
      widest: '0.1em',
    }
  },

  // Spacing System
  spacing: {
    0: '0px',
    1: '0.25rem',   // 4px
    2: '0.5rem',    // 8px
    3: '0.75rem',   // 12px
    4: '1rem',      // 16px
    5: '1.25rem',   // 20px
    6: '1.5rem',    // 24px
    8: '2rem',      // 32px
    10: '2.5rem',   // 40px
    12: '3rem',     // 48px
    16: '4rem',     // 64px
    20: '5rem',     // 80px
    24: '6rem',     // 96px
    32: '8rem',     // 128px
    40: '10rem',    // 160px
    48: '12rem',    // 192px
    56: '14rem',    // 224px
    64: '16rem',    // 256px
  },

  // Border Radius System
  borderRadius: {
    none: '0px',
    sm: '0.125rem',   // 2px
    base: '0.25rem',  // 4px
    md: '0.375rem',   // 6px
    lg: '0.5rem',     // 8px
    xl: '0.75rem',    // 12px
    '2xl': '1rem',    // 16px
    '3xl': '1.5rem',  // 24px
    full: '9999px',
  },

  // Shadow System
  shadows: {
    xs: '0 1px 2px 0 rgb(0 0 0 / 0.05)',
    sm: '0 1px 3px 0 rgb(0 0 0 / 0.1), 0 1px 2px -1px rgb(0 0 0 / 0.1)',
    base: '0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1)',
    md: '0 10px 15px -3px rgb(0 0 0 / 0.1), 0 4px 6px -4px rgb(0 0 0 / 0.1)',
    lg: '0 20px 25px -5px rgb(0 0 0 / 0.1), 0 8px 10px -6px rgb(0 0 0 / 0.1)',
    xl: '0 25px 50px -12px rgb(0 0 0 / 0.25)',
    inner: 'inset 0 2px 4px 0 rgb(0 0 0 / 0.05)',
    glow: {
      sm: '0 0 10px rgb(var(--primary) / 0.3)',
      base: '0 0 20px rgb(var(--primary) / 0.4)',
      lg: '0 0 30px rgb(var(--primary) / 0.5)',
    }
  },

  // Animation System
  animations: {
    durations: {
      fast: '150ms',
      base: '200ms',
      slow: '300ms',
      slower: '500ms',
    },
    
    easings: {
      linear: 'linear',
      in: 'cubic-bezier(0.4, 0, 1, 1)',
      out: 'cubic-bezier(0, 0, 0.2, 1)',
      inOut: 'cubic-bezier(0.4, 0, 0.2, 1)',
      bounce: 'cubic-bezier(0.68, -0.55, 0.265, 1.55)',
      elastic: 'cubic-bezier(0.175, 0.885, 0.32, 1.275)',
    },
    
    keyframes: {
      fadeIn: {
        from: { opacity: 0 },
        to: { opacity: 1 }
      },
      slideUp: {
        from: { opacity: 0, transform: 'translateY(20px)' },
        to: { opacity: 1, transform: 'translateY(0)' }
      },
      slideRight: {
        from: { opacity: 0, transform: 'translateX(-20px)' },
        to: { opacity: 1, transform: 'translateX(0)' }
      },
      scale: {
        from: { transform: 'scale(0.95)' },
        to: { transform: 'scale(1)' }
      },
      pulse: {
        '0%, 100%': { opacity: 1 },
        '50%': { opacity: 0.5 }
      },
      spin: {
        to: { transform: 'rotate(360deg)' }
      },
      ping: {
        '75%, 100%': {
          transform: 'scale(2)',
          opacity: 0
        }
      },
      bounce: {
        '0%, 100%': {
          transform: 'translateY(-25%)',
          animationTimingFunction: 'cubic-bezier(0.8, 0, 1, 1)'
        },
        '50%': {
          transform: 'none',
          animationTimingFunction: 'cubic-bezier(0, 0, 0.2, 1)'
        }
      }
    }
  },

  // Breakpoints System
  breakpoints: {
    xs: '475px',
    sm: '640px',
    md: '768px',
    lg: '1024px',
    xl: '1280px',
    '2xl': '1536px',
    '3xl': '1920px',
    '4xl': '2560px',
  },

  // Z-Index System
  zIndex: {
    hide: -1,
    auto: 'auto',
    base: 0,
    docked: 10,
    dropdown: 1000,
    sticky: 1100,
    banner: 1200,
    overlay: 1300,
    modal: 1400,
    popover: 1500,
    skipLink: 1600,
    toast: 1700,
    tooltip: 1800,
  },

  // Component Variants
  components: {
    button: {
      sizes: {
        xs: { padding: '0.25rem 0.5rem', fontSize: '0.75rem' },
        sm: { padding: '0.375rem 0.75rem', fontSize: '0.875rem' },
        base: { padding: '0.5rem 1rem', fontSize: '1rem' },
        lg: { padding: '0.75rem 1.5rem', fontSize: '1.125rem' },
        xl: { padding: '1rem 2rem', fontSize: '1.25rem' },
      }
    },
    
    card: {
      variants: {
        default: {
          background: 'hsl(var(--card))',
          border: '1px solid hsl(var(--border))',
          borderRadius: designTokens.borderRadius.lg,
          padding: designTokens.spacing[6],
          boxShadow: designTokens.shadows.sm,
        },
        elevated: {
          background: 'hsl(var(--card))',
          border: '1px solid hsl(var(--border))',
          borderRadius: designTokens.borderRadius.xl,
          padding: designTokens.spacing[8],
          boxShadow: designTokens.shadows.lg,
        },
        glass: {
          background: 'rgba(255, 255, 255, 0.05)',
          backdropFilter: 'blur(16px)',
          border: '1px solid rgba(255, 255, 255, 0.1)',
          borderRadius: designTokens.borderRadius.xl,
          padding: designTokens.spacing[6],
        }
      }
    }
  }
} as const

export type DesignTokens = typeof designTokens

// Utility functions for accessing design tokens
export const getSpacing = (scale: keyof typeof designTokens.spacing) => designTokens.spacing[scale]
export const getFontSize = (size: keyof typeof designTokens.typography.fontSizes) => designTokens.typography.fontSizes[size]
export const getColor = (category: keyof typeof designTokens.colors, shade?: string) => {
  const colorCategory = designTokens.colors[category]
  if (shade && typeof colorCategory === 'object' && shade in colorCategory) {
    return (colorCategory as any)[shade]
  }
  return colorCategory
}
export const getShadow = (level: keyof typeof designTokens.shadows) => designTokens.shadows[level]
export const getBorderRadius = (size: keyof typeof designTokens.borderRadius) => designTokens.borderRadius[size]