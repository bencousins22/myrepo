import React, { useCallback, useEffect, useRef, useState } from 'react'
import { Command as CommandPrimitive } from 'cmdk'
import { Dialog, DialogContent } from '@/components/ui/dialog'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import {
  Search,
  Terminal,
  Settings,
  Key,
  Brain,
  Smartphone,
  Shield,
  Activity,
  Code2,
  Palette,
  Users,
  Zap,
  HelpCircle,
  ExternalLink,
  ArrowRight,
  Hash,
  Globe,
  Database,
  Cpu,
  Monitor,
  Moon,
  Sun,
  Play,
  Square,
  RotateCcw,
  Download,
  Upload,
  Copy,
  FileText,
  Folder,
  Command as CommandIcon
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { useTheme } from 'next-themes'
import { motion, AnimatePresence } from 'framer-motion'

export interface CommandAction {
  id: string
  title: string
  subtitle?: string
  icon?: React.ReactNode
  keywords?: string[]
  section: string
  shortcut?: string[]
  action: () => void | Promise<void>
  disabled?: boolean
}

interface CommandPaletteProps {
  isOpen: boolean
  onOpenChange: (open: boolean) => void
  onNavigate?: (tab: string) => void
  serverStatus?: {
    running: boolean
    url: string
  }
  onServerToggle?: () => void
  onServerRestart?: () => void
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  isOpen,
  onOpenChange,
  onNavigate,
  serverStatus,
  onServerToggle,
  onServerRestart
}) => {
  const [search, setSearch] = useState('')
  const { theme, setTheme } = useTheme()
  const commandRef = useRef<HTMLDivElement>(null)

  // Define all available commands
  const commands: CommandAction[] = [
    // Navigation Commands
    {
      id: 'nav-overview',
      title: 'Go to Overview',
      subtitle: 'Dashboard home page',
      icon: <Monitor className="w-4 h-4" />,
      section: 'Navigation',
      keywords: ['dashboard', 'home', 'overview'],
      shortcut: ['g', 'o'],
      action: () => onNavigate?.('overview')
    },
    {
      id: 'nav-terminal',
      title: 'Go to Terminal',
      subtitle: 'Interactive terminal interface',
      icon: <Terminal className="w-4 h-4" />,
      section: 'Navigation',
      keywords: ['terminal', 'cli', 'command'],
      shortcut: ['g', 't'],
      action: () => onNavigate?.('terminal')
    },
    {
      id: 'nav-settings',
      title: 'Go to Settings',
      subtitle: 'Configure application preferences',
      icon: <Settings className="w-4 h-4" />,
      section: 'Navigation',
      keywords: ['settings', 'config', 'preferences'],
      shortcut: ['g', 's'],
      action: () => onNavigate?.('settings')
    },
    {
      id: 'nav-api-keys',
      title: 'Go to API Keys',
      subtitle: 'Manage API keys and tokens',
      icon: <Key className="w-4 h-4" />,
      section: 'Navigation',
      keywords: ['api', 'keys', 'tokens', 'auth'],
      shortcut: ['g', 'k'],
      action: () => onNavigate?.('api-keys')
    },
    {
      id: 'nav-claude',
      title: 'Go to Claude Desktop',
      subtitle: 'AI chat interface',
      icon: <Brain className="w-4 h-4" />,
      section: 'Navigation',
      keywords: ['claude', 'ai', 'chat', 'assistant'],
      shortcut: ['g', 'c'],
      action: () => onNavigate?.('claude')
    },
    {
      id: 'nav-mobile',
      title: 'Go to Mobile',
      subtitle: 'Mobile app connection and QR code',
      icon: <Smartphone className="w-4 h-4" />,
      section: 'Navigation',
      keywords: ['mobile', 'qr', 'phone', 'app'],
      shortcut: ['g', 'm'],
      action: () => onNavigate?.('mobile')
    },
    {
      id: 'nav-auth',
      title: 'Go to Authentication',
      subtitle: 'Manage login and authentication',
      icon: <Shield className="w-4 h-4" />,
      section: 'Navigation',
      keywords: ['auth', 'login', 'google', 'signin'],
      shortcut: ['g', 'a'],
      action: () => onNavigate?.('auth')
    },
    {
      id: 'nav-monitoring',
      title: 'Go to Monitoring',
      subtitle: 'System health and metrics',
      icon: <Activity className="w-4 h-4" />,
      section: 'Navigation',
      keywords: ['monitoring', 'metrics', 'health', 'performance'],
      shortcut: ['g', 'n'],
      action: () => onNavigate?.('monitoring')
    },
    {
      id: 'nav-research',
      title: 'Go to Research',
      subtitle: 'Web research tools',
      icon: <Globe className="w-4 h-4" />,
      section: 'Navigation',
      keywords: ['research', 'web', 'search', 'browse'],
      shortcut: ['g', 'r'],
      action: () => onNavigate?.('research')
    },

    // Server Commands
    {
      id: 'server-toggle',
      title: serverStatus?.running ? 'Stop Server' : 'Start Server',
      subtitle: serverStatus?.running ? 'Stop the AI server' : 'Start the AI server',
      icon: serverStatus?.running ? <Square className="w-4 h-4" /> : <Play className="w-4 h-4" />,
      section: 'Server',
      keywords: ['server', 'start', 'stop', 'toggle'],
      shortcut: ['s', 't'],
      action: () => onServerToggle?.()
    },
    {
      id: 'server-restart',
      title: 'Restart Server',
      subtitle: 'Restart the AI server with current config',
      icon: <RotateCcw className="w-4 h-4" />,
      section: 'Server',
      keywords: ['server', 'restart', 'reload'],
      shortcut: ['s', 'r'],
      disabled: !serverStatus?.running,
      action: () => onServerRestart?.()
    },
    {
      id: 'server-copy-url',
      title: 'Copy Server URL',
      subtitle: 'Copy server URL to clipboard',
      icon: <Copy className="w-4 h-4" />,
      section: 'Server',
      keywords: ['copy', 'url', 'server', 'clipboard'],
      shortcut: ['s', 'c'],
      disabled: !serverStatus?.running,
      action: async () => {
        if (serverStatus?.url) {
          await navigator.clipboard.writeText(serverStatus.url)
        }
      }
    },

    // Theme Commands
    {
      id: 'theme-dark',
      title: 'Switch to Dark Theme',
      subtitle: 'Set dark color scheme',
      icon: <Moon className="w-4 h-4" />,
      section: 'Appearance',
      keywords: ['theme', 'dark', 'mode'],
      shortcut: ['t', 'd'],
      disabled: theme === 'dark',
      action: () => setTheme('dark')
    },
    {
      id: 'theme-light',
      title: 'Switch to Light Theme',
      subtitle: 'Set light color scheme',
      icon: <Sun className="w-4 h-4" />,
      section: 'Appearance',
      keywords: ['theme', 'light', 'mode'],
      shortcut: ['t', 'l'],
      disabled: theme === 'light',
      action: () => setTheme('light')
    },
    {
      id: 'theme-system',
      title: 'Use System Theme',
      subtitle: 'Follow system color preference',
      icon: <Monitor className="w-4 h-4" />,
      section: 'Appearance',
      keywords: ['theme', 'system', 'auto'],
      shortcut: ['t', 's'],
      disabled: theme === 'system',
      action: () => setTheme('system')
    },

    // Utility Commands
    {
      id: 'util-reload',
      title: 'Reload Application',
      subtitle: 'Refresh the entire application',
      icon: <RotateCcw className="w-4 h-4" />,
      section: 'Utility',
      keywords: ['reload', 'refresh', 'restart'],
      shortcut: ['r', 'r'],
      action: () => window.location.reload()
    },
    {
      id: 'util-devtools',
      title: 'Open Developer Tools',
      subtitle: 'Open browser developer tools',
      icon: <Code2 className="w-4 h-4" />,
      section: 'Utility',
      keywords: ['dev', 'developer', 'tools', 'inspect'],
      shortcut: ['d', 't'],
      action: () => {
        // For Tauri, we'd use a different approach
        if (typeof window !== 'undefined' && 'chrome' in window) {
          // @ts-ignore
          window.chrome?.devtools?.open?.()
        }
      }
    },
    {
      id: 'help-shortcuts',
      title: 'View Keyboard Shortcuts',
      subtitle: 'Show all available keyboard shortcuts',
      icon: <HelpCircle className="w-4 h-4" />,
      section: 'Help',
      keywords: ['help', 'shortcuts', 'hotkeys', 'keyboard'],
      shortcut: ['?'],
      action: () => {
        // Would open shortcuts modal
        console.log('Show shortcuts help')
      }
    }
  ]

  // Filter commands based on search
  const filteredCommands = React.useMemo(() => {
    if (!search) return commands

    const searchLower = search.toLowerCase()
    return commands.filter((command) => {
      const matchTitle = command.title.toLowerCase().includes(searchLower)
      const matchSubtitle = command.subtitle?.toLowerCase().includes(searchLower)
      const matchKeywords = command.keywords?.some(keyword => 
        keyword.toLowerCase().includes(searchLower)
      )
      const matchSection = command.section.toLowerCase().includes(searchLower)
      
      return matchTitle || matchSubtitle || matchKeywords || matchSection
    })
  }, [search, commands])

  // Group commands by section
  const commandsBySection = React.useMemo(() => {
    const groups: Record<string, CommandAction[]> = {}
    
    filteredCommands.forEach((command) => {
      if (!groups[command.section]) {
        groups[command.section] = []
      }
      groups[command.section].push(command)
    })
    
    return groups
  }, [filteredCommands])

  // Handle keyboard shortcuts globally
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Command palette toggle (Cmd/Ctrl + K)
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault()
        onOpenChange(!isOpen)
        return
      }

      // Only handle other shortcuts if command palette is closed
      if (isOpen) return

      // Two-key shortcuts
      const twoKeyShortcuts = [
        { keys: ['g', 'o'], commandId: 'nav-overview' },
        { keys: ['g', 't'], commandId: 'nav-terminal' },
        { keys: ['g', 's'], commandId: 'nav-settings' },
        { keys: ['g', 'k'], commandId: 'nav-api-keys' },
        { keys: ['g', 'c'], commandId: 'nav-claude' },
        { keys: ['g', 'm'], commandId: 'nav-mobile' },
        { keys: ['g', 'a'], commandId: 'nav-auth' },
        { keys: ['g', 'n'], commandId: 'nav-monitoring' },
        { keys: ['g', 'r'], commandId: 'nav-research' },
        { keys: ['s', 't'], commandId: 'server-toggle' },
        { keys: ['s', 'r'], commandId: 'server-restart' },
        { keys: ['s', 'c'], commandId: 'server-copy-url' },
        { keys: ['t', 'd'], commandId: 'theme-dark' },
        { keys: ['t', 'l'], commandId: 'theme-light' },
        { keys: ['t', 's'], commandId: 'theme-system' },
        { keys: ['r', 'r'], commandId: 'util-reload' },
        { keys: ['d', 't'], commandId: 'util-devtools' }
      ]

      // Handle ? key for help
      if (e.key === '?' && !e.shiftKey) {
        e.preventDefault()
        const helpCommand = commands.find(cmd => cmd.id === 'help-shortcuts')
        helpCommand?.action()
        return
      }

      // For now, just handle single key shortcuts in command palette
      // Two-key shortcuts would require a more complex state machine
    }

    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, onOpenChange, commands])

  const runCommand = useCallback((command: CommandAction) => {
    if (command.disabled) return
    
    command.action()
    onOpenChange(false)
    setSearch('')
  }, [onOpenChange])

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="overflow-hidden p-0 shadow-lg max-w-[640px]">
        <CommandPrimitive 
          ref={commandRef}
          className="[&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:font-medium [&_[cmdk-group-heading]]:text-muted-foreground [&_[cmdk-group]:not([hidden])_~[cmdk-group]]:pt-0 [&_[cmdk-group]]:px-2 [&_[cmdk-input-wrapper]_svg]:h-5 [&_[cmdk-input-wrapper]_svg]:w-5 [&_[cmdk-input]]:h-12 [&_[cmdk-item]]:px-2 [&_[cmdk-item]]:py-3 [&_[cmdk-item]_svg]:h-5 [&_[cmdk-item]_svg]:w-5"
        >
          <div className="flex items-center border-b px-3" cmdk-input-wrapper="">
            <Search className="mr-2 h-4 w-4 shrink-0 opacity-50" />
            <CommandPrimitive.Input
              value={search}
              onValueChange={setSearch}
              className="flex h-11 w-full rounded-md bg-transparent py-3 text-sm outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed disabled:opacity-50"
              placeholder="Type a command or search..."
              autoFocus
            />
            <Badge variant="secondary" className="ml-2 text-xs">
              <CommandIcon className="w-3 h-3 mr-1" />
              {Object.keys(commandsBySection).length > 0 ? filteredCommands.length : 0} results
            </Badge>
          </div>

          <CommandPrimitive.List className="max-h-[400px] overflow-y-auto overflow-x-hidden">
            <CommandPrimitive.Empty className="py-6 text-center text-sm text-muted-foreground">
              No commands found.
            </CommandPrimitive.Empty>

            <AnimatePresence>
              {Object.entries(commandsBySection).map(([section, sectionCommands]) => (
                <motion.div
                  key={section}
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.2 }}
                >
                  <CommandPrimitive.Group heading={section}>
                    {sectionCommands.map((command, index) => (
                      <motion.div
                        key={command.id}
                        initial={{ opacity: 0, x: -10 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ duration: 0.2, delay: index * 0.05 }}
                      >
                        <CommandPrimitive.Item
                          value={`${command.title} ${command.subtitle} ${command.keywords?.join(' ')}`}
                          onSelect={() => runCommand(command)}
                          disabled={command.disabled}
                          className={cn(
                            "relative flex cursor-pointer select-none items-center rounded-sm px-2 py-1.5 text-sm outline-none aria-selected:bg-accent aria-selected:text-accent-foreground data-[disabled]:pointer-events-none data-[disabled]:opacity-50 hover:bg-accent/50 transition-colors",
                            command.disabled && "opacity-50 cursor-not-allowed"
                          )}
                        >
                          <div className="flex items-center gap-3 flex-1">
                            <div className="flex h-8 w-8 items-center justify-center rounded-md border bg-background">
                              {command.icon}
                            </div>
                            
                            <div className="flex-1">
                              <div className="font-medium">{command.title}</div>
                              {command.subtitle && (
                                <div className="text-xs text-muted-foreground">
                                  {command.subtitle}
                                </div>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center gap-2">
                            {command.shortcut && (
                              <div className="flex items-center gap-1">
                                {command.shortcut.map((key, i) => (
                                  <React.Fragment key={key}>
                                    {i > 0 && <ArrowRight className="w-3 h-3 text-muted-foreground" />}
                                    <kbd className="pointer-events-none inline-flex h-5 select-none items-center gap-1 rounded border bg-muted px-1.5 font-mono text-[10px] font-medium text-muted-foreground opacity-100">
                                      {key}
                                    </kbd>
                                  </React.Fragment>
                                ))}
                              </div>
                            )}
                          </div>
                        </CommandPrimitive.Item>
                      </motion.div>
                    ))}
                  </CommandPrimitive.Group>
                  
                  {Object.keys(commandsBySection).indexOf(section) < Object.keys(commandsBySection).length - 1 && (
                    <Separator className="my-1" />
                  )}
                </motion.div>
              ))}
            </AnimatePresence>
          </CommandPrimitive.List>

          <div className="border-t px-3 py-2">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <div className="flex items-center gap-4">
                <span className="flex items-center gap-1">
                  <kbd className="pointer-events-none inline-flex h-5 select-none items-center gap-1 rounded border bg-muted px-1.5 font-mono text-[10px] font-medium text-muted-foreground opacity-100">
                    ↵
                  </kbd>
                  to select
                </span>
                <span className="flex items-center gap-1">
                  <kbd className="pointer-events-none inline-flex h-5 select-none items-center gap-1 rounded border bg-muted px-1.5 font-mono text-[10px] font-medium text-muted-foreground opacity-100">
                    ↑↓
                  </kbd>
                  to navigate
                </span>
              </div>
              <span className="flex items-center gap-1">
                <kbd className="pointer-events-none inline-flex h-5 select-none items-center gap-1 rounded border bg-muted px-1.5 font-mono text-[10px] font-medium text-muted-foreground opacity-100">
                  esc
                </kbd>
                to close
              </span>
            </div>
          </div>
        </CommandPrimitive>
      </DialogContent>
    </Dialog>
  )
}

export default CommandPalette