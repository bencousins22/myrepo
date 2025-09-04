import { useState, useEffect } from "react"
import { invoke } from "@tauri-apps/api/core"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Separator } from "@/components/ui/separator"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import {
  Plus,
  Settings,
  Play,
  Square,
  Trash2,
  Edit3,
  Server,
  Code,
  Database,
  Globe,
  Calculator,
  Terminal as TerminalIcon,
  GitBranch,
  FileText
} from "lucide-react"
import { toast } from "@/components/ui/use-toast"

interface Skill {
  id: string
  name: string
  description: string
  category: string
  status: 'active' | 'inactive' | 'error'
  last_used?: string
  usage_count: number
}

interface MCPServer {
  id: string
  name: string
  description: string
  endpoint: string
  status: 'connected' | 'disconnected' | 'error'
  tools: string[]
  last_connected?: string
}

interface SkillsManagerProps {
  className?: string
}

const DEFAULT_MCP_SERVERS: MCPServer[] = [
  // Core System Servers
  {
    id: 'filesystem',
    name: 'File System Server',
    description: 'Read, write, and manage files and directories',
    endpoint: 'http://localhost:3001',
    status: 'disconnected',
    tools: ['read_file', 'write_file', 'list_directory', 'create_directory', 'move_file', 'copy_file', 'delete_file']
  },
  {
    id: 'git',
    name: 'Git Server',
    description: 'Version control operations and repository management',
    endpoint: 'http://localhost:3002',
    status: 'disconnected',
    tools: ['status', 'commit', 'push', 'pull', 'branch', 'merge', 'diff', 'log', 'stash']
  },
  {
    id: 'shell',
    name: 'Shell Server',
    description: 'Execute system commands and scripts',
    endpoint: 'http://localhost:3005',
    status: 'disconnected',
    tools: ['execute', 'run_script', 'get_output', 'spawn_process', 'kill_process']
  },

  // OpenAI MCP Servers
  {
    id: 'openai-chat',
    name: 'OpenAI Chat Server',
    description: 'Advanced conversational AI with GPT models',
    endpoint: 'http://localhost:3007',
    status: 'disconnected',
    tools: ['chat_completion', 'stream_chat', 'function_calling', 'vision_analysis', 'embeddings']
  },
  {
    id: 'openai-assistants',
    name: 'OpenAI Assistants Server',
    description: 'Create and manage AI assistants with custom tools',
    endpoint: 'http://localhost:3008',
    status: 'disconnected',
    tools: ['create_assistant', 'update_assistant', 'delete_assistant', 'run_thread', 'upload_file', 'create_vector_store']
  },
  {
    id: 'openai-realtime',
    name: 'OpenAI Realtime Server',
    description: 'Real-time audio and video processing',
    endpoint: 'http://localhost:3009',
    status: 'disconnected',
    tools: ['audio_transcription', 'audio_translation', 'speech_synthesis', 'realtime_session', 'video_analysis']
  },
  {
    id: 'openai-moderation',
    name: 'OpenAI Moderation Server',
    description: 'Content moderation and safety checking',
    endpoint: 'http://localhost:3010',
    status: 'disconnected',
    tools: ['moderate_text', 'moderate_image', 'check_safety', 'classify_content', 'detect_harm']
  },
  {
    id: 'openai-fine-tuning',
    name: 'OpenAI Fine-tuning Server',
    description: 'Custom model training and fine-tuning',
    endpoint: 'http://localhost:3011',
    status: 'disconnected',
    tools: ['create_fine_tune', 'list_fine_tunes', 'cancel_fine_tune', 'delete_model', 'upload_dataset', 'validate_dataset']
  },
  {
    id: 'openai-dalle',
    name: 'OpenAI DALL-E Server',
    description: 'AI-powered image generation and editing',
    endpoint: 'http://localhost:3012',
    status: 'disconnected',
    tools: ['generate_image', 'edit_image', 'create_variation', 'inpaint_image', 'outpaint_image']
  },

  // Additional Utility Servers
  {
    id: 'web',
    name: 'Web Server',
    description: 'HTTP requests, web scraping, and API interactions',
    endpoint: 'http://localhost:3003',
    status: 'disconnected',
    tools: ['get', 'post', 'put', 'delete', 'scrape', 'crawl', 'parse_html', 'extract_data']
  },
  {
    id: 'database',
    name: 'Database Server',
    description: 'SQL database operations and queries',
    endpoint: 'http://localhost:3004',
    status: 'disconnected',
    tools: ['query', 'insert', 'update', 'delete', 'create_table', 'backup', 'restore', 'migrate']
  },
  {
    id: 'calculator',
    name: 'Calculator Server',
    description: 'Mathematical computations and formulas',
    endpoint: 'http://localhost:3006',
    status: 'disconnected',
    tools: ['evaluate', 'solve', 'plot', 'statistics', 'algebra', 'calculus', 'geometry']
  },

  // Specialized OpenAI Servers
  {
    id: 'openai-whisper',
    name: 'OpenAI Whisper Server',
    description: 'Advanced speech recognition and transcription',
    endpoint: 'http://localhost:3013',
    status: 'disconnected',
    tools: ['transcribe_audio', 'translate_audio', 'detect_language', 'get_segments', 'word_timestamps']
  },
  {
    id: 'openai-embeddings',
    name: 'OpenAI Embeddings Server',
    description: 'Text and code embeddings for semantic search',
    endpoint: 'http://localhost:3014',
    status: 'disconnected',
    tools: ['create_embedding', 'batch_embeddings', 'semantic_search', 'similarity_score', 'cluster_texts']
  }
]

export function SkillsManager({ className }: SkillsManagerProps) {
  const [skills, setSkills] = useState<Skill[]>([])
  const [mcpServers, setMcpServers] = useState<MCPServer[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [selectedCategory, setSelectedCategory] = useState<string>('all')
  const [isCreateSkillOpen, setIsCreateSkillOpen] = useState(false)
  const [newSkill, setNewSkill] = useState({
    name: '',
    description: '',
    category: 'custom'
  })

  useEffect(() => {
    loadSkills()
    checkMCPServers()
  }, [])

  const loadSkills = async () => {
    try {
      setIsLoading(true)
      const files = await invoke<string[]>("list_skills")
      const mapped: Skill[] = files.map((f, idx) => ({
        id: String(idx + 1),
        name: f.replace(/\.py$/i, ''),
        description: f,
        category: 'custom',
        status: 'active',
        usage_count: 0
      }))
      setSkills(mapped)
    } catch (error) {
      toast({
        title: "Error",
        description: `Failed to load skills: ${error}`,
        variant: "destructive"
      })
    } finally {
      setIsLoading(false)
    }
  }

  const checkMCPServers = async () => {
    // No mock servers to display by default
    setMcpServers([])
  }

  const createSkill = async () => {
    if (!newSkill.name.trim()) return

    try {
      // In a real implementation, this would create a skill on the backend
      const skill: Skill = {
        id: Date.now().toString(),
        name: newSkill.name,
        description: newSkill.description,
        category: newSkill.category,
        status: 'active',
        usage_count: 0
      }

      setSkills(prev => [...prev, skill])
      setNewSkill({ name: '', description: '', category: 'custom' })
      setIsCreateSkillOpen(false)

      toast({
        title: "Success",
        description: `Skill "${skill.name}" created successfully`
      })
    } catch (error) {
      toast({
        title: "Error",
        description: `Failed to create skill: ${error}`,
        variant: "destructive"
      })
    }
  }

  const toggleMCPServer = async (serverId: string) => {
    try {
      const server = mcpServers.find(s => s.id === serverId)
      if (!server) return

      // In a real implementation, this would connect/disconnect the MCP server
      const newStatus = server.status === 'connected' ? 'disconnected' : 'connected'

      setMcpServers(prev => prev.map(s =>
        s.id === serverId
          ? { ...s, status: newStatus, last_connected: newStatus === 'connected' ? new Date().toISOString() : s.last_connected }
          : s
      ))

      toast({
        title: "Success",
        description: `${server.name} ${newStatus === 'connected' ? 'connected' : 'disconnected'}`
      })
    } catch (error) {
      toast({
        title: "Error",
        description: `Failed to toggle MCP server: ${error}`,
        variant: "destructive"
      })
    }
  }

  const getCategoryIcon = (category: string) => {
    switch (category) {
      case 'web': return <Globe className="w-4 h-4" />
      case 'filesystem': return <FileText className="w-4 h-4" />
      case 'database': return <Database className="w-4 h-4" />
      case 'development': return <Code className="w-4 h-4" />
      case 'git': return <GitBranch className="w-4 h-4" />
      case 'shell': return <TerminalIcon className="w-4 h-4" />
      case 'calculator': return <Calculator className="w-4 h-4" />
      default: return <Settings className="w-4 h-4" />
    }
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'active':
      case 'connected': return 'bg-green-500'
      case 'inactive':
      case 'disconnected': return 'bg-gray-500'
      case 'error': return 'bg-red-500'
      default: return 'bg-gray-500'
    }
  }

  const filteredSkills = selectedCategory === 'all'
    ? skills
    : skills.filter(skill => skill.category === selectedCategory)

  return (
    <div className={`h-full flex flex-col space-y-6 ${className}`}>
      {/* Skills Section */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <Settings className="w-5 h-5" />
              Skills Management
            </CardTitle>
            <Dialog open={isCreateSkillOpen} onOpenChange={setIsCreateSkillOpen}>
              <DialogTrigger asChild>
                <Button size="sm" className="flex items-center gap-2">
                  <Plus className="w-4 h-4" />
                  Create Skill
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Create New Skill</DialogTitle>
                </DialogHeader>
                <div className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="skill-name">Skill Name</Label>
                    <Input
                      id="skill-name"
                      value={newSkill.name}
                      onChange={(e) => setNewSkill(prev => ({ ...prev, name: e.target.value }))}
                      placeholder="Enter skill name"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="skill-description">Description</Label>
                    <Textarea
                      id="skill-description"
                      value={newSkill.description}
                      onChange={(e) => setNewSkill(prev => ({ ...prev, description: e.target.value }))}
                      placeholder="Describe what this skill does"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="skill-category">Category</Label>
                    <Select
                      value={newSkill.category}
                      onValueChange={(value) => setNewSkill(prev => ({ ...prev, category: value }))}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="custom">Custom</SelectItem>
                        <SelectItem value="web">Web</SelectItem>
                        <SelectItem value="filesystem">File System</SelectItem>
                        <SelectItem value="database">Database</SelectItem>
                        <SelectItem value="development">Development</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="flex justify-end gap-2">
                    <Button variant="outline" onClick={() => setIsCreateSkillOpen(false)}>
                      Cancel
                    </Button>
                    <Button onClick={createSkill}>
                      Create Skill
                    </Button>
                  </div>
                </div>
              </DialogContent>
            </Dialog>
          </div>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <Label>Filter by category:</Label>
              <Select value={selectedCategory} onValueChange={setSelectedCategory}>
                <SelectTrigger className="w-48">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Skills</SelectItem>
                  <SelectItem value="web">Web</SelectItem>
                  <SelectItem value="filesystem">File System</SelectItem>
                  <SelectItem value="database">Database</SelectItem>
                  <SelectItem value="development">Development</SelectItem>
                  <SelectItem value="custom">Custom</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <ScrollArea className="h-64">
              <div className="space-y-3">
                {filteredSkills.map((skill) => (
                  <div key={skill.id} className="flex items-center justify-between p-3 border rounded-lg">
                    <div className="flex items-center gap-3">
                      {getCategoryIcon(skill.category)}
                      <div>
                        <h4 className="font-medium">{skill.name}</h4>
                        <p className="text-sm text-muted-foreground">{skill.description}</p>
                        <div className="flex items-center gap-2 mt-1">
                          <Badge variant="outline" className="text-xs">
                            {skill.category}
                          </Badge>
                          <Badge variant="secondary" className="text-xs">
                            Used {skill.usage_count} times
                          </Badge>
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className={`w-2 h-2 rounded-full ${getStatusColor(skill.status)}`} />
                      <span className="text-sm capitalize">{skill.status}</span>
                      <Button variant="ghost" size="sm">
                        <Edit3 className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </ScrollArea>
          </div>
        </CardContent>
      </Card>

      {/* MCP Servers Section */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Server className="w-5 h-5" />
            MCP Servers
          </CardTitle>
        </CardHeader>
        <CardContent>
          <ScrollArea className="h-80">
            <div className="space-y-4">
              {mcpServers.map((server) => (
                <div key={server.id} className="flex items-center justify-between p-4 border rounded-lg">
                  <div className="flex items-center gap-3">
                    {getCategoryIcon(server.id)}
                    <div>
                      <h4 className="font-medium">{server.name}</h4>
                      <p className="text-sm text-muted-foreground">{server.description}</p>
                      <div className="flex items-center gap-2 mt-2">
                        <Badge variant="outline" className="text-xs">
                          {server.endpoint}
                        </Badge>
                        <Badge variant="secondary" className="text-xs">
                          {server.tools.length} tools
                        </Badge>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className={`w-2 h-2 rounded-full ${getStatusColor(server.status)}`} />
                    <span className="text-sm capitalize">{server.status}</span>
                    <Button
                      variant={server.status === 'connected' ? 'destructive' : 'default'}
                      size="sm"
                      onClick={() => toggleMCPServer(server.id)}
                      className="flex items-center gap-2"
                    >
                      {server.status === 'connected' ? (
                        <>
                          <Square className="w-4 h-4" />
                          Disconnect
                        </>
                      ) : (
                        <>
                          <Play className="w-4 h-4" />
                          Connect
                        </>
                      )}
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </ScrollArea>
        </CardContent>
      </Card>
    </div>
  )
}
