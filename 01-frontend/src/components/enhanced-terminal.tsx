import { useState, useEffect, useRef, useCallback, useMemo } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ScrollArea } from '@/components/ui/scroll-area'
import { 
  Terminal, 
  Plus, 
  X, 
  Settings, 
  History, 
  Search,
  Copy,
  Download,
  Upload,
  Maximize2,
  Minimize2,
  RotateCcw,
  Play,
  Square,
  Volume2,
  VolumeX,
  ChevronUp,
  ChevronDown,
  Code2,
  Zap
} from 'lucide-react'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Separator } from '@/components/ui/separator'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { Label } from '@/components/ui/label'
import { cn } from '@/lib/utils'
import { accessibilityHelpers } from '@/lib/accessibility'

// Syntax highlighting for different languages
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter'
import { oneDark, oneLight } from 'react-syntax-highlighter/dist/esm/styles/prism'
import { useTheme } from 'next-themes'

interface TerminalTab {
  id: string
  title: string
  active: boolean
  type: 'ssh' | 'local' | 'docker' | 'python' | 'node'
  status: 'connected' | 'disconnected' | 'error'
  history: TerminalEntry[]
  currentDirectory: string
  environment: Record<string, string>
}

interface TerminalEntry {
  id: string
  timestamp: number
  type: 'input' | 'output' | 'error' | 'system'
  content: string
  command?: string
  exitCode?: number
  duration?: number
  language?: string
}

interface CommandSuggestion {
  command: string
  description: string
  category: string
  popularity: number
}

interface TerminalTheme {
  name: string
  background: string
  foreground: string
  cursor: string
  selection: string
  black: string
  red: string
  green: string
  yellow: string
  blue: string
  magenta: string
  cyan: string
  white: string
}

const defaultThemes: Record<string, TerminalTheme> = {
  dark: {
    name: 'Dark',
    background: '#1e1e2e',
    foreground: '#cdd6f4',
    cursor: '#f38ba8',
    selection: '#45475a',
    black: '#45475a',
    red: '#f38ba8',
    green: '#a6e3a1',
    yellow: '#f9e2af',
    blue: '#89b4fa',
    magenta: '#f5c2e7',
    cyan: '#94e2d5',
    white: '#bac2de'
  },
  light: {
    name: 'Light',
    background: '#eff1f5',
    foreground: '#4c4f69',
    cursor: '#d20f39',
    selection: '#acb0be',
    black: '#5c5f77',
    red: '#d20f39',
    green: '#40a02b',
    yellow: '#df8e1d',
    blue: '#1e66f5',
    magenta: '#ea76cb',
    cyan: '#179299',
    white: '#4c4f69'
  }
}

// Common command suggestions
const commonCommands: CommandSuggestion[] = [
  { command: 'ls -la', description: 'List all files with details', category: 'file', popularity: 95 },
  { command: 'cd ..', description: 'Move to parent directory', category: 'navigation', popularity: 90 },
  { command: 'pwd', description: 'Print working directory', category: 'navigation', popularity: 85 },
  { command: 'mkdir', description: 'Create directory', category: 'file', popularity: 80 },
  { command: 'rm -rf', description: 'Remove files/directories recursively', category: 'file', popularity: 75 },
  { command: 'cp -r', description: 'Copy files/directories recursively', category: 'file', popularity: 70 },
  { command: 'mv', description: 'Move/rename files', category: 'file', popularity: 70 },
  { command: 'grep -r', description: 'Search text in files recursively', category: 'search', popularity: 85 },
  { command: 'find . -name', description: 'Find files by name', category: 'search', popularity: 80 },
  { command: 'chmod +x', description: 'Make file executable', category: 'permissions', popularity: 65 },
  { command: 'chown', description: 'Change file ownership', category: 'permissions', popularity: 60 },
  { command: 'ps aux', description: 'List running processes', category: 'system', popularity: 75 },
  { command: 'kill -9', description: 'Force kill process', category: 'system', popularity: 70 },
  { command: 'top', description: 'Display running processes', category: 'system', popularity: 65 },
  { command: 'htop', description: 'Interactive process viewer', category: 'system', popularity: 70 },
  { command: 'df -h', description: 'Show disk space usage', category: 'system', popularity: 75 },
  { command: 'du -sh', description: 'Show directory size', category: 'system', popularity: 70 },
  { command: 'free -m', description: 'Show memory usage', category: 'system', popularity: 65 },
  { command: 'uname -a', description: 'System information', category: 'system', popularity: 60 },
  { command: 'history', description: 'Show command history', category: 'history', popularity: 80 },
  { command: 'cat', description: 'Display file contents', category: 'file', popularity: 85 },
  { command: 'less', description: 'View file with pagination', category: 'file', popularity: 75 },
  { command: 'tail -f', description: 'Follow file changes', category: 'file', popularity: 80 },
  { command: 'head -n', description: 'Show first N lines', category: 'file', popularity: 70 },
  { command: 'wget', description: 'Download files from web', category: 'network', popularity: 70 },
  { command: 'curl -X', description: 'Make HTTP requests', category: 'network', popularity: 80 },
  { command: 'ssh', description: 'Secure shell connection', category: 'network', popularity: 85 },
  { command: 'scp', description: 'Secure copy over network', category: 'network', popularity: 65 },
  { command: 'rsync -av', description: 'Sync directories', category: 'network', popularity: 70 },
  { command: 'git status', description: 'Show git status', category: 'git', popularity: 95 },
  { command: 'git add .', description: 'Add all changes', category: 'git', popularity: 90 },
  { command: 'git commit -m', description: 'Commit with message', category: 'git', popularity: 90 },
  { command: 'git push', description: 'Push changes to remote', category: 'git', popularity: 85 },
  { command: 'git pull', description: 'Pull changes from remote', category: 'git', popularity: 85 },
  { command: 'git log --oneline', description: 'Show commit history', category: 'git', popularity: 80 },
  { command: 'git branch', description: 'List branches', category: 'git', popularity: 75 },
  { command: 'git checkout', description: 'Switch branch/commit', category: 'git', popularity: 80 },
  { command: 'npm install', description: 'Install npm packages', category: 'node', popularity: 90 },
  { command: 'npm start', description: 'Start npm script', category: 'node', popularity: 85 },
  { command: 'npm run build', description: 'Run build script', category: 'node', popularity: 80 },
  { command: 'yarn add', description: 'Add yarn package', category: 'node', popularity: 75 },
  { command: 'python -m pip install', description: 'Install Python package', category: 'python', popularity: 85 },
  { command: 'python3 -m venv', description: 'Create virtual environment', category: 'python', popularity: 80 },
  { command: 'source activate', description: 'Activate virtual environment', category: 'python', popularity: 75 },
  { command: 'docker ps', description: 'List running containers', category: 'docker', popularity: 85 },
  { command: 'docker images', description: 'List docker images', category: 'docker', popularity: 80 },
  { command: 'docker run -it', description: 'Run container interactively', category: 'docker', popularity: 85 },
  { command: 'docker exec -it', description: 'Execute command in container', category: 'docker', popularity: 80 },
  { command: 'docker build -t', description: 'Build docker image', category: 'docker', popularity: 75 },
  { command: 'docker compose up', description: 'Start docker compose services', category: 'docker', popularity: 80 }
]

export const EnhancedTerminal: React.FC<{
  className?: string
  onCommand?: (command: string, tabId: string) => void
  onTabChange?: (tabId: string) => void
}> = ({ className, onCommand, onTabChange }) => {
  const { theme } = useTheme()
  const [tabs, setTabs] = useState<TerminalTab[]>([
    {
      id: 'main',
      title: 'Main Terminal',
      active: true,
      type: 'local',
      status: 'connected',
      history: [],
      currentDirectory: '~',
      environment: {}
    }
  ])
  
  const [activeTabId, setActiveTabId] = useState('main')
  const [commandInput, setCommandInput] = useState('')
  const [commandHistory, setCommandHistory] = useState<string[]>([])
  const [historyIndex, setHistoryIndex] = useState(-1)
  const [suggestions, setSuggestions] = useState<CommandSuggestion[]>([])
  const [showSuggestions, setShowSuggestions] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [showSearch, setShowSearch] = useState(false)
  
  // Terminal settings
  const [settings, setSettings] = useState({
    fontSize: 14,
    fontFamily: 'JetBrains Mono',
    theme: theme === 'dark' ? 'dark' : 'light',
    soundEnabled: true,
    autoComplete: true,
    syntaxHighlighting: true,
    showTimestamps: true
  })

  const inputRef = useRef<HTMLInputElement>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  const terminalTheme = defaultThemes[settings.theme]

  const activeTab = useMemo(() => 
    tabs.find(tab => tab.id === activeTabId) || tabs[0], 
    [tabs, activeTabId]
  )

  // Auto-scroll to bottom
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [activeTab?.history])

  // Command suggestions
  useEffect(() => {
    if (!commandInput.trim() || !settings.autoComplete) {
      setSuggestions([])
      setShowSuggestions(false)
      return
    }

    const filtered = commonCommands
      .filter(cmd => 
        cmd.command.toLowerCase().includes(commandInput.toLowerCase()) ||
        cmd.description.toLowerCase().includes(commandInput.toLowerCase())
      )
      .sort((a, b) => b.popularity - a.popularity)
      .slice(0, 5)

    setSuggestions(filtered)
    setShowSuggestions(filtered.length > 0)
  }, [commandInput, settings.autoComplete])

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Focus terminal input with Ctrl+`
      if (e.ctrlKey && e.key === '`') {
        e.preventDefault()
        inputRef.current?.focus()
        return
      }

      // Only handle other shortcuts when input is focused
      if (document.activeElement !== inputRef.current) return

      switch (e.key) {
        case 'ArrowUp':
          e.preventDefault()
          if (historyIndex < commandHistory.length - 1) {
            const newIndex = historyIndex + 1
            setHistoryIndex(newIndex)
            setCommandInput(commandHistory[commandHistory.length - 1 - newIndex] || '')
          }
          break

        case 'ArrowDown':
          e.preventDefault()
          if (historyIndex > 0) {
            const newIndex = historyIndex - 1
            setHistoryIndex(newIndex)
            setCommandInput(commandHistory[commandHistory.length - 1 - newIndex] || '')
          } else if (historyIndex === 0) {
            setHistoryIndex(-1)
            setCommandInput('')
          }
          break

        case 'Tab':
          e.preventDefault()
          if (showSuggestions && suggestions.length > 0) {
            setCommandInput(suggestions[0].command)
            setShowSuggestions(false)
          }
          break

        case 'Escape':
          setShowSuggestions(false)
          setShowSearch(false)
          break
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [historyIndex, commandHistory, showSuggestions, suggestions])

  const createNewTab = useCallback((type: TerminalTab['type'] = 'local') => {
    const newTab: TerminalTab = {
      id: `tab-${Date.now()}`,
      title: `${type.charAt(0).toUpperCase() + type.slice(1)} Terminal`,
      active: false,
      type,
      status: 'connected',
      history: [],
      currentDirectory: '~',
      environment: {}
    }
    
    setTabs(prev => [...prev, newTab])
    setActiveTabId(newTab.id)
    onTabChange?.(newTab.id)
  }, [onTabChange])

  const closeTab = useCallback((tabId: string) => {
    if (tabs.length <= 1) return
    
    setTabs(prev => {
      const filtered = prev.filter(tab => tab.id !== tabId)
      if (activeTabId === tabId && filtered.length > 0) {
        setActiveTabId(filtered[0].id)
        onTabChange?.(filtered[0].id)
      }
      return filtered
    })
  }, [tabs.length, activeTabId, onTabChange])

  const executeCommand = useCallback(async (command: string) => {
    if (!command.trim()) return

    // Add to history
    setCommandHistory(prev => [...prev.slice(-49), command]) // Keep last 50 commands
    setHistoryIndex(-1)

    // Add command to current tab's history
    const timestamp = Date.now()
    const commandEntry: TerminalEntry = {
      id: `entry-${timestamp}`,
      timestamp,
      type: 'input',
      content: command,
      command
    }

    setTabs(prev => prev.map(tab => 
      tab.id === activeTabId 
        ? { ...tab, history: [...tab.history, commandEntry] }
        : tab
    ))

    // Clear input
    setCommandInput('')
    setShowSuggestions(false)

    // Execute command (placeholder - in real app this would call backend)
    onCommand?.(command, activeTabId)

    // Simulate command output (replace with actual execution logic)
    setTimeout(() => {
      const outputEntry: TerminalEntry = {
        id: `entry-${Date.now()}`,
        timestamp: Date.now(),
        type: 'output',
        content: `Executed: ${command}\\nOutput would appear here...`,
        language: detectLanguage(command)
      }

      setTabs(prev => prev.map(tab => 
        tab.id === activeTabId 
          ? { ...tab, history: [...tab.history, outputEntry] }
          : tab
      ))
    }, 100)
  }, [activeTabId, onCommand])

  const detectLanguage = (command: string): string => {
    if (command.startsWith('python')) return 'python'
    if (command.startsWith('node') || command.startsWith('npm')) return 'javascript'
    if (command.startsWith('git')) return 'bash'
    if (command.startsWith('docker')) return 'dockerfile'
    if (command.includes('curl') || command.includes('wget')) return 'bash'
    return 'bash'
  }

  const clearHistory = useCallback(() => {
    setTabs(prev => prev.map(tab => 
      tab.id === activeTabId 
        ? { ...tab, history: [] }
        : tab
    ))
  }, [activeTabId])

  const exportHistory = useCallback(() => {
    const history = activeTab?.history || []
    const exportData = history.map(entry => ({
      timestamp: new Date(entry.timestamp).toISOString(),
      type: entry.type,
      content: entry.content,
      command: entry.command
    }))
    
    const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `terminal-history-${activeTab?.title}-${new Date().toISOString().split('T')[0]}.json`
    a.click()
    URL.revokeObjectURL(url)
  }, [activeTab])

  const getEntryIcon = (type: TerminalEntry['type']) => {
    switch (type) {
      case 'input': return <ChevronUp className="w-3 h-3 text-blue-400" />
      case 'output': return <ChevronDown className="w-3 h-3 text-green-400" />
      case 'error': return <X className="w-3 h-3 text-red-400" />
      case 'system': return <Settings className="w-3 h-3 text-yellow-400" />
      default: return <Terminal className="w-3 h-3" />
    }
  }

  const filteredHistory = useMemo(() => {
    if (!searchQuery.trim()) return activeTab?.history || []
    
    return (activeTab?.history || []).filter(entry =>
      entry.content.toLowerCase().includes(searchQuery.toLowerCase()) ||
      entry.command?.toLowerCase().includes(searchQuery.toLowerCase())
    )
  }, [activeTab?.history, searchQuery])

  return (
    <Card className={cn("flex flex-col h-full", className)}>
      {/* Terminal Header */}
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Terminal className="w-5 h-5" />
            <CardTitle>Enhanced Terminal</CardTitle>
            {activeTab && (
              <Badge variant={activeTab.status === 'connected' ? 'default' : 'destructive'}>
                {activeTab.status}
              </Badge>
            )}
          </div>
          
          <div className="flex items-center gap-2">
            {/* Search Toggle */}
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowSearch(!showSearch)}
              className={cn(showSearch && "bg-primary/10")}
            >
              <Search className="w-4 h-4" />
            </Button>
            
            {/* History Export */}
            <Button variant="outline" size="sm" onClick={exportHistory}>
              <Download className="w-4 h-4" />
            </Button>
            
            {/* Settings */}
            <Popover>
              <PopoverTrigger asChild>
                <Button variant="outline" size="sm">
                  <Settings className="w-4 h-4" />
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-80">
                <div className="space-y-4">
                  <h4 className="font-medium">Terminal Settings</h4>
                  
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <Label htmlFor="syntax-highlighting">Syntax Highlighting</Label>
                      <Switch
                        id="syntax-highlighting"
                        checked={settings.syntaxHighlighting}
                        onCheckedChange={(checked) => 
                          setSettings(prev => ({ ...prev, syntaxHighlighting: checked }))
                        }
                      />
                    </div>
                    
                    <div className="flex items-center justify-between">
                      <Label htmlFor="auto-complete">Auto Complete</Label>
                      <Switch
                        id="auto-complete"
                        checked={settings.autoComplete}
                        onCheckedChange={(checked) => 
                          setSettings(prev => ({ ...prev, autoComplete: checked }))
                        }
                      />
                    </div>
                    
                    <div className="flex items-center justify-between">
                      <Label htmlFor="timestamps">Show Timestamps</Label>
                      <Switch
                        id="timestamps"
                        checked={settings.showTimestamps}
                        onCheckedChange={(checked) => 
                          setSettings(prev => ({ ...prev, showTimestamps: checked }))
                        }
                      />
                    </div>
                    
                    <div className="space-y-2">
                      <Label htmlFor="font-size">Font Size</Label>
                      <Select
                        value={settings.fontSize.toString()}
                        onValueChange={(value) => 
                          setSettings(prev => ({ ...prev, fontSize: parseInt(value) }))
                        }
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="12">12px</SelectItem>
                          <SelectItem value="14">14px</SelectItem>
                          <SelectItem value="16">16px</SelectItem>
                          <SelectItem value="18">18px</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                </div>
              </PopoverContent>
            </Popover>
            
            {/* Clear History */}
            <Button variant="outline" size="sm" onClick={clearHistory}>
              <RotateCcw className="w-4 h-4" />
            </Button>
          </div>
        </div>

        {/* Search Bar */}
        <AnimatePresence>
          {showSearch && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="mt-2"
            >
              <Input
                placeholder="Search command history..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="text-sm"
              />
            </motion.div>
          )}
        </AnimatePresence>
      </CardHeader>

      {/* Tabs */}
      <div className="px-6 border-b">
        <Tabs value={activeTabId} onValueChange={setActiveTabId}>
          <div className="flex items-center justify-between">
            <TabsList className="h-8">
              {tabs.map((tab) => (
                <TabsTrigger 
                  key={tab.id} 
                  value={tab.id}
                  className="text-xs px-3 group relative"
                >
                  <div className="flex items-center gap-2">
                    <div className={cn(
                      "w-2 h-2 rounded-full",
                      tab.status === 'connected' ? 'bg-green-500' : 
                      tab.status === 'error' ? 'bg-red-500' : 'bg-yellow-500'
                    )} />
                    {tab.title}
                    {tabs.length > 1 && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation()
                          closeTab(tab.id)
                        }}
                        className="ml-1 hover:bg-muted rounded p-0.5 opacity-0 group-hover:opacity-100 transition-opacity"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                </TabsTrigger>
              ))}
            </TabsList>
            
            <Button
              variant="outline"
              size="sm"
              onClick={() => createNewTab()}
              className="h-8"
            >
              <Plus className="w-4 h-4" />
            </Button>
          </div>
        </Tabs>
      </div>

      {/* Terminal Content */}
      <CardContent className="flex-1 p-0 overflow-hidden">
        <div className="h-full flex flex-col">
          {/* Terminal History */}
          <ScrollArea className="flex-1" ref={scrollRef}>
            <div 
              className="p-4 font-mono text-sm space-y-2"
              style={{
                backgroundColor: terminalTheme.background,
                color: terminalTheme.foreground,
                fontSize: settings.fontSize
              }}
            >
              {filteredHistory.map((entry) => (
                <motion.div
                  key={entry.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className={cn(
                    "flex gap-2 p-2 rounded border-l-2",
                    entry.type === 'input' && "border-blue-500 bg-blue-500/5",
                    entry.type === 'output' && "border-green-500 bg-green-500/5",
                    entry.type === 'error' && "border-red-500 bg-red-500/5",
                    entry.type === 'system' && "border-yellow-500 bg-yellow-500/5"
                  )}
                >
                  <div className="flex-shrink-0 mt-0.5">
                    {getEntryIcon(entry.type)}
                  </div>
                  
                  <div className="flex-1 min-w-0">
                    {settings.showTimestamps && (
                      <div className="text-xs text-muted-foreground mb-1">
                        {new Date(entry.timestamp).toLocaleTimeString()}
                      </div>
                    )}
                    
                    {settings.syntaxHighlighting && entry.language ? (
                      <SyntaxHighlighter
                        style={theme === 'dark' ? oneDark : oneLight}
                        language={entry.language}
                        customStyle={{
                          margin: 0,
                          padding: 0,
                          backgroundColor: 'transparent',
                          fontSize: 'inherit',
                          fontFamily: 'inherit'
                        }}
                      >
                        {entry.content}
                      </SyntaxHighlighter>
                    ) : (
                      <pre className="whitespace-pre-wrap break-words text-sm">
                        {entry.content}
                      </pre>
                    )}
                  </div>
                  
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => navigator.clipboard.writeText(entry.content)}
                    className="flex-shrink-0 opacity-0 group-hover:opacity-100 h-6 w-6 p-0"
                  >
                    <Copy className="w-3 h-3" />
                  </Button>
                </motion.div>
              ))}
            </div>
          </ScrollArea>

          {/* Command Input */}
          <div className="border-t p-4 space-y-2">
            {/* Command Suggestions */}
            <AnimatePresence>
              {showSuggestions && (
                <motion.div
                  initial={{ opacity: 0, y: -10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  className="bg-popover border rounded-md p-2 space-y-1"
                >
                  {suggestions.map((suggestion, index) => (
                    <button
                      key={suggestion.command}
                      onClick={() => {
                        setCommandInput(suggestion.command)
                        setShowSuggestions(false)
                        inputRef.current?.focus()
                      }}
                      className={cn(
                        "w-full text-left px-2 py-1 rounded text-sm hover:bg-accent",
                        index === 0 && "bg-accent/50"
                      )}
                    >
                      <div className="font-mono text-primary">{suggestion.command}</div>
                      <div className="text-xs text-muted-foreground">{suggestion.description}</div>
                    </button>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
            
            {/* Input Field */}
            <div className="flex items-center gap-2">
              <span className="font-mono text-primary">$</span>
              <Input
                ref={inputRef}
                value={commandInput}
                onChange={(e) => setCommandInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    executeCommand(commandInput)
                  }
                }}
                placeholder="Enter command..."
                className="flex-1 font-mono bg-transparent border-none focus-visible:ring-0"
                autoComplete="off"
                spellCheck={false}
              />
              <Button
                onClick={() => executeCommand(commandInput)}
                size="sm"
                disabled={!commandInput.trim()}
              >
                <Play className="w-4 h-4" />
              </Button>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

export default EnhancedTerminal