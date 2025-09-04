/**
 * Accessibility utilities and WCAG 2.1 AA compliance helpers
 */

// Color contrast utilities
export const getContrastRatio = (color1: string, color2: string): number => {
  const getLuminance = (color: string): number => {
    // Convert hex to RGB
    const hex = color.replace('#', '')
    const r = parseInt(hex.substr(0, 2), 16) / 255
    const g = parseInt(hex.substr(2, 2), 16) / 255
    const b = parseInt(hex.substr(4, 2), 16) / 255

    // Apply gamma correction
    const gamma = (c: number) => c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)
    
    const rLinear = gamma(r)
    const gLinear = gamma(g)
    const bLinear = gamma(b)

    // Calculate relative luminance
    return 0.2126 * rLinear + 0.7152 * gLinear + 0.0722 * bLinear
  }

  const l1 = getLuminance(color1)
  const l2 = getLuminance(color2)
  const lighter = Math.max(l1, l2)
  const darker = Math.min(l1, l2)

  return (lighter + 0.05) / (darker + 0.05)
}

export const meetsWCAGAA = (foreground: string, background: string): boolean => {
  return getContrastRatio(foreground, background) >= 4.5
}

export const meetsWCAGAAA = (foreground: string, background: string): boolean => {
  return getContrastRatio(foreground, background) >= 7
}

// Focus management
export class FocusManager {
  private static instance: FocusManager
  private focusableElements: HTMLElement[] = []
  private currentIndex = -1

  static getInstance(): FocusManager {
    if (!FocusManager.instance) {
      FocusManager.instance = new FocusManager()
    }
    return FocusManager.instance
  }

  updateFocusableElements(): void {
    const focusableSelectors = [
      'button:not([disabled])',
      'input:not([disabled])',
      'select:not([disabled])',
      'textarea:not([disabled])',
      'a[href]',
      '[tabindex]:not([tabindex="-1"])',
      '[contenteditable]'
    ].join(', ')

    this.focusableElements = Array.from(
      document.querySelectorAll(focusableSelectors)
    ) as HTMLElement[]
    
    this.currentIndex = this.focusableElements.findIndex(
      el => el === document.activeElement
    )
  }

  focusNext(): void {
    this.updateFocusableElements()
    if (this.focusableElements.length === 0) return
    
    this.currentIndex = (this.currentIndex + 1) % this.focusableElements.length
    this.focusableElements[this.currentIndex]?.focus()
  }

  focusPrevious(): void {
    this.updateFocusableElements()
    if (this.focusableElements.length === 0) return
    
    this.currentIndex = this.currentIndex <= 0 
      ? this.focusableElements.length - 1 
      : this.currentIndex - 1
    this.focusableElements[this.currentIndex]?.focus()
  }

  focusFirst(): void {
    this.updateFocusableElements()
    if (this.focusableElements.length > 0) {
      this.currentIndex = 0
      this.focusableElements[0]?.focus()
    }
  }

  focusLast(): void {
    this.updateFocusableElements()
    if (this.focusableElements.length > 0) {
      this.currentIndex = this.focusableElements.length - 1
      this.focusableElements[this.currentIndex]?.focus()
    }
  }

  trapFocus(container: HTMLElement): () => void {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Tab') return

      const focusableElements = container.querySelectorAll(
        'button, input, select, textarea, a[href], [tabindex]:not([tabindex="-1"])'
      ) as NodeListOf<HTMLElement>

      const firstElement = focusableElements[0]
      const lastElement = focusableElements[focusableElements.length - 1]

      if (e.shiftKey) {
        if (document.activeElement === firstElement) {
          e.preventDefault()
          lastElement?.focus()
        }
      } else {
        if (document.activeElement === lastElement) {
          e.preventDefault()
          firstElement?.focus()
        }
      }
    }

    container.addEventListener('keydown', handleKeyDown)
    return () => container.removeEventListener('keydown', handleKeyDown)
  }
}

// Screen reader utilities
export const announceToScreenReader = (message: string, priority: 'polite' | 'assertive' = 'polite'): void => {
  const announcement = document.createElement('div')
  announcement.setAttribute('aria-live', priority)
  announcement.setAttribute('aria-atomic', 'true')
  announcement.className = 'sr-only'
  announcement.textContent = message

  document.body.appendChild(announcement)

  // Remove after announcement
  setTimeout(() => {
    document.body.removeChild(announcement)
  }, 1000)
}

// Keyboard navigation helpers
export const createKeyboardHandler = (keyMap: Record<string, () => void>) => {
  return (event: KeyboardEvent) => {
    const key = event.key.toLowerCase()
    const ctrlKey = event.ctrlKey || event.metaKey
    const shiftKey = event.shiftKey
    const altKey = event.altKey

    let keyString = key
    if (ctrlKey) keyString = `ctrl+${keyString}`
    if (shiftKey) keyString = `shift+${keyString}`
    if (altKey) keyString = `alt+${keyString}`

    const handler = keyMap[keyString]
    if (handler) {
      event.preventDefault()
      event.stopPropagation()
      handler()
    }
  }
}

// ARIA utilities
export const generateId = (prefix: string = 'component'): string => {
  return `${prefix}-${Math.random().toString(36).substr(2, 9)}`
}

export const setAriaLabel = (element: HTMLElement, label: string): void => {
  element.setAttribute('aria-label', label)
}

export const setAriaDescribedBy = (element: HTMLElement, describedById: string): void => {
  const existing = element.getAttribute('aria-describedby')
  const ids = existing ? `${existing} ${describedById}` : describedById
  element.setAttribute('aria-describedby', ids)
}

export const setAriaExpanded = (element: HTMLElement, expanded: boolean): void => {
  element.setAttribute('aria-expanded', expanded.toString())
}

export const setAriaSelected = (element: HTMLElement, selected: boolean): void => {
  element.setAttribute('aria-selected', selected.toString())
}

export const setAriaPressed = (element: HTMLElement, pressed: boolean): void => {
  element.setAttribute('aria-pressed', pressed.toString())
}

// High contrast mode detection
export const isHighContrastMode = (): boolean => {
  return window.matchMedia('(prefers-contrast: high)').matches
}

// Reduced motion detection
export const prefersReducedMotion = (): boolean => {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

// Color scheme detection
export const getPreferredColorScheme = (): 'light' | 'dark' => {
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

// Text scaling utilities
export const getTextScaleFactor = (): number => {
  const testElement = document.createElement('div')
  testElement.style.width = '1rem'
  testElement.style.height = '1rem'
  testElement.style.position = 'absolute'
  testElement.style.visibility = 'hidden'
  
  document.body.appendChild(testElement)
  const remSize = testElement.offsetWidth
  document.body.removeChild(testElement)
  
  return remSize / 16 // 16px is the standard rem size
}

// Skip links utilities
export const createSkipLink = (target: string, text: string): HTMLAnchorElement => {
  const skipLink = document.createElement('a')
  skipLink.href = `#${target}`
  skipLink.textContent = text
  skipLink.className = 'skip-link'
  skipLink.style.cssText = `
    position: absolute;
    top: -40px;
    left: 6px;
    background: var(--primary);
    color: var(--primary-foreground);
    padding: 8px 16px;
    border-radius: 4px;
    text-decoration: none;
    font-weight: 500;
    z-index: 9999;
    transition: top 0.3s ease;
  `

  skipLink.addEventListener('focus', () => {
    skipLink.style.top = '6px'
  })

  skipLink.addEventListener('blur', () => {
    skipLink.style.top = '-40px'
  })

  return skipLink
}

// Voice control helpers
export const enableVoiceControl = (): void => {
  if (!('webkitSpeechRecognition' in window) && !('SpeechRecognition' in window)) {
    console.warn('Speech recognition not supported')
    return
  }

  const SpeechRecognition = (window as any).webkitSpeechRecognition || (window as any).SpeechRecognition
  const recognition = new SpeechRecognition()
  
  recognition.continuous = true
  recognition.interimResults = false
  recognition.lang = 'en-US'

  const commands: Record<string, () => void> = {
    'navigate overview': () => window.dispatchEvent(new CustomEvent('app:navigate', { detail: { tab: 'overview' } })),
    'navigate terminal': () => window.dispatchEvent(new CustomEvent('app:navigate', { detail: { tab: 'terminal' } })),
    'navigate settings': () => window.dispatchEvent(new CustomEvent('app:navigate', { detail: { tab: 'settings' } })),
    'start server': () => window.dispatchEvent(new CustomEvent('app:start-server')),
    'stop server': () => window.dispatchEvent(new CustomEvent('app:stop-server')),
    'open command palette': () => window.dispatchEvent(new CustomEvent('app:open-command-palette')),
    'close modal': () => {
      const closeButton = document.querySelector('[aria-label="Close"]') as HTMLElement
      closeButton?.click()
    }
  }

  recognition.onresult = (event: any) => {
    const transcript = event.results[event.results.length - 1][0].transcript.toLowerCase().trim()
    const command = commands[transcript]
    
    if (command) {
      command()
      announceToScreenReader(`Executing command: ${transcript}`)
    } else {
      announceToScreenReader('Command not recognized')
    }
  }

  recognition.onerror = (event: any) => {
    console.error('Speech recognition error:', event.error)
    announceToScreenReader('Speech recognition error occurred')
  }

  // Start recognition with a keyboard shortcut
  document.addEventListener('keydown', (e) => {
    if (e.ctrlKey && e.shiftKey && e.key === 'V') {
      e.preventDefault()
      recognition.start()
      announceToScreenReader('Voice control activated. Listening for commands.')
    }
  })
}

// Accessibility validation
export const validateAccessibility = (element: HTMLElement): string[] => {
  const issues: string[] = []

  // Check for missing alt text on images
  const images = element.querySelectorAll('img')
  images.forEach((img, index) => {
    if (!img.getAttribute('alt')) {
      issues.push(`Image ${index + 1} missing alt text`)
    }
  })

  // Check for missing labels on form controls
  const formControls = element.querySelectorAll('input, select, textarea')
  formControls.forEach((control, index) => {
    const id = control.getAttribute('id')
    const ariaLabel = control.getAttribute('aria-label')
    const ariaLabelledBy = control.getAttribute('aria-labelledby')
    
    if (id) {
      const label = element.querySelector(`label[for="${id}"]`)
      if (!label && !ariaLabel && !ariaLabelledBy) {
        issues.push(`Form control ${index + 1} missing label`)
      }
    } else if (!ariaLabel && !ariaLabelledBy) {
      issues.push(`Form control ${index + 1} missing label`)
    }
  })

  // Check for missing headings hierarchy
  const headings = element.querySelectorAll('h1, h2, h3, h4, h5, h6')
  let lastLevel = 0
  headings.forEach((heading, index) => {
    const level = parseInt(heading.tagName.charAt(1))
    if (level > lastLevel + 1 && index > 0) {
      issues.push(`Heading level skip detected at heading ${index + 1}`)
    }
    lastLevel = level
  })

  // Check for buttons without accessible names
  const buttons = element.querySelectorAll('button')
  buttons.forEach((button, index) => {
    const text = button.textContent?.trim()
    const ariaLabel = button.getAttribute('aria-label')
    const ariaLabelledBy = button.getAttribute('aria-labelledby')
    
    if (!text && !ariaLabel && !ariaLabelledBy) {
      issues.push(`Button ${index + 1} missing accessible name`)
    }
  })

  // Check for links without accessible names
  const links = element.querySelectorAll('a[href]')
  links.forEach((link, index) => {
    const text = link.textContent?.trim()
    const ariaLabel = link.getAttribute('aria-label')
    
    if (!text && !ariaLabel) {
      issues.push(`Link ${index + 1} missing accessible name`)
    }
  })

  return issues
}

export const accessibilityHelpers = {
  FocusManager,
  announceToScreenReader,
  createKeyboardHandler,
  generateId,
  setAriaLabel,
  setAriaDescribedBy,
  setAriaExpanded,
  setAriaSelected,
  setAriaPressed,
  isHighContrastMode,
  prefersReducedMotion,
  getPreferredColorScheme,
  getTextScaleFactor,
  createSkipLink,
  enableVoiceControl,
  validateAccessibility,
  meetsWCAGAA,
  meetsWCAGAAA,
  getContrastRatio
}