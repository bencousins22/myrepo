import React, { useState, useEffect, useCallback, useMemo } from 'react'
import { motion, AnimatePresence, DragControls, useDragControls } from 'framer-motion'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { Avatar, AvatarImage, AvatarFallback } from '@/components/ui/avatar'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Calendar } from '@/components/ui/calendar'
import { 
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import {
  Users,
  Plus,
  Calendar as CalendarIcon,
  Clock,
  CheckCircle2,
  Circle,
  AlertTriangle,
  Zap,
  MessageSquare,
  Link2,
  Share2,
  Filter,
  Search,
  Bell,
  Settings,
  Archive,
  Trash2,
  Edit3,
  Flag,
  User,
  Globe,
  Lock,
  Unlock,
  Eye,
  EyeOff,
  GitBranch,
  Activity,
  TrendingUp,
  MoreHorizontal,
  GripVertical,
  Network,
  Database,
  Cpu,
  Bot
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { format, addDays, isToday, isTomorrow, isThisWeek } from 'date-fns'

// Types for the collaborative planner
interface TeamMember {
  id: string
  name: string
  email: string
  avatar?: string
  role: 'admin' | 'manager' | 'member' | 'viewer'
  status: 'online' | 'away' | 'busy' | 'offline'
  timezone: string
  lastActive: number
}

interface Task {
  id: string
  title: string
  description?: string
  status: 'todo' | 'in-progress' | 'review' | 'done' | 'blocked'
  priority: 'low' | 'medium' | 'high' | 'urgent'
  assignees: string[] // member IDs
  project: string
  tags: string[]
  dueDate?: Date
  startDate?: Date
  estimatedHours?: number
  actualHours?: number
  createdBy: string
  createdAt: Date
  updatedAt: Date
  comments: TaskComment[]
  attachments: TaskAttachment[]
  parentTask?: string // For subtasks
  progress: number // 0-100
  dependencies: string[] // Task IDs this depends on
  uplink?: UplinkConnection
}

interface TaskComment {
  id: string
  authorId: string
  content: string
  createdAt: Date
  edited?: boolean
  mentions: string[]
}

interface TaskAttachment {
  id: string
  name: string
  url: string
  type: string
  size: number
  uploadedBy: string
  uploadedAt: Date
}

interface Project {
  id: string
  name: string
  description?: string
  color: string
  owner: string
  members: string[]
  status: 'planning' | 'active' | 'on-hold' | 'completed' | 'archived'
  startDate?: Date
  endDate?: Date
  visibility: 'public' | 'private' | 'team'
  uplinks: UplinkConnection[]
}

interface UplinkConnection {
  id: string
  name: string
  type: '01-ai' | 'github' | 'slack' | 'discord' | 'notion' | 'linear' | 'jira' | 'custom'
  status: 'connected' | 'disconnected' | 'syncing' | 'error'
  endpoint: string
  apiKey?: string
  webhookUrl?: string
  lastSync: Date
  syncInterval: number // minutes
  bidirectional: boolean
  autoSync: boolean
  filters: Record<string, any>
}

interface Schedule {
  id: string
  title: string
  type: 'meeting' | 'deadline' | 'milestone' | 'event' | 'break'
  start: Date
  end: Date
  attendees: string[]
  description?: string
  location?: string
  recurring?: {
    pattern: 'daily' | 'weekly' | 'monthly'
    interval: number
    until?: Date
  }
  reminders: Array<{
    type: 'email' | 'push' | 'slack'
    minutes: number
  }>
  uplink?: UplinkConnection
}

interface RealtimeUpdate {
  type: 'task_update' | 'task_create' | 'task_delete' | 'member_join' | 'member_leave' | 'comment_add' | 'uplink_sync'
  userId: string
  timestamp: Date
  data: any
}

// Mock data for development
const mockTeamMembers: TeamMember[] = [
  {
    id: 'user-1',
    name: 'Alice Johnson',
    email: 'alice@example.com',
    avatar: '/api/placeholder/32/32',
    role: 'admin',
    status: 'online',
    timezone: 'America/New_York',
    lastActive: Date.now()
  },
  {
    id: 'user-2',
    name: 'Bob Smith',
    email: 'bob@example.com',
    role: 'manager',
    status: 'busy',
    timezone: 'America/Los_Angeles',
    lastActive: Date.now() - 300000
  },
  {
    id: 'user-3',
    name: 'Carol Davis',
    email: 'carol@example.com',
    role: 'member',
    status: 'away',
    timezone: 'Europe/London',
    lastActive: Date.now() - 1800000
  }
]

const mockProjects: Project[] = [
  {
    id: 'proj-1',
    name: '01 AI Integration',
    description: 'Integrate 01 AI capabilities across all platforms',
    color: '#3B82F6',
    owner: 'user-1',
    members: ['user-1', 'user-2', 'user-3'],
    status: 'active',
    visibility: 'team',
    uplinks: [
      {
        id: 'uplink-1',
        name: '01 AI Assistant',
        type: '01-ai',
        status: 'connected',
        endpoint: 'ws://localhost:10101',
        lastSync: new Date(),
        syncInterval: 5,
        bidirectional: true,
        autoSync: true,
        filters: { priority: 'high' }
      }
    ]
  },
  {
    id: 'proj-2',
    name: 'Team Collaboration Platform',
    description: 'Build real-time team collaboration features',
    color: '#10B981',
    owner: 'user-2',
    members: ['user-1', 'user-2'],
    status: 'active',
    visibility: 'public',
    uplinks: []
  }
]

const mockUplinks: UplinkConnection[] = [
  {
    id: 'uplink-1',
    name: '01 AI Assistant',
    type: '01-ai',
    status: 'connected',
    endpoint: 'ws://localhost:10101',
    lastSync: new Date(),
    syncInterval: 5,
    bidirectional: true,
    autoSync: true,
    filters: {}
  },
  {
    id: 'uplink-2',
    name: 'GitHub Issues',
    type: 'github',
    status: 'connected',
    endpoint: 'https://api.github.com',
    lastSync: new Date(Date.now() - 600000),
    syncInterval: 30,
    bidirectional: false,
    autoSync: true,
    filters: { repo: 'team/project' }
  },
  {
    id: 'uplink-3',
    name: 'Slack Workspace',
    type: 'slack',
    status: 'disconnected',
    endpoint: 'https://hooks.slack.com/services/xxx',
    lastSync: new Date(Date.now() - 3600000),
    syncInterval: 15,
    bidirectional: true,
    autoSync: false,
    filters: { channel: '#general' }
  }
]

export const TeamPlannerDashboard: React.FC<{
  className?: string
}> = ({ className }) => {
  const [currentView, setCurrentView] = useState<'tasks' | 'calendar' | 'team' | 'projects' | 'uplinks'>('tasks')
  const [tasks, setTasks] = useState<Task[]>([])
  const [projects, setProjects] = useState<Project[]>(mockProjects)
  const [teamMembers, setTeamMembers] = useState<TeamMember[]>(mockTeamMembers)
  const [uplinks, setUplinks] = useState<UplinkConnection[]>(mockUplinks)
  const [selectedProject, setSelectedProject] = useState<string>('all')
  const [filterStatus, setFilterStatus] = useState<string>('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [showNewTaskDialog, setShowNewTaskDialog] = useState(false)
  const [showUplinkDialog, setShowUplinkDialog] = useState(false)
  const [realtimeUpdates, setRealtimeUpdates] = useState<RealtimeUpdate[]>([])
  
  // New task form
  const [newTask, setNewTask] = useState<Partial<Task>>({
    title: '',
    description: '',
    priority: 'medium',
    status: 'todo',
    assignees: [],
    project: selectedProject === 'all' ? projects[0]?.id : selectedProject,
    tags: [],
    progress: 0
  })

  // Real-time connection simulation
  useEffect(() => {
    // Simulate real-time updates
    const interval = setInterval(() => {
      // Random update simulation
      if (Math.random() < 0.1) { // 10% chance every second
        const updateTypes = ['task_update', 'member_join', 'uplink_sync'] as const
        const randomUpdate: RealtimeUpdate = {
          type: updateTypes[Math.floor(Math.random() * updateTypes.length)],
          userId: mockTeamMembers[Math.floor(Math.random() * mockTeamMembers.length)].id,
          timestamp: new Date(),
          data: {}
        }
        
        setRealtimeUpdates(prev => [randomUpdate, ...prev.slice(0, 9)]) // Keep last 10
      }
    }, 1000)

    return () => clearInterval(interval)
  }, [])

  // Uplink sync simulation
  useEffect(() => {
    const syncUplinks = () => {
      setUplinks(prev => prev.map(uplink => {
        if (uplink.autoSync && uplink.status === 'connected') {
          const timeSinceLastSync = Date.now() - uplink.lastSync.getTime()
          const syncIntervalMs = uplink.syncInterval * 60 * 1000
          
          if (timeSinceLastSync >= syncIntervalMs) {
            // Simulate sync
            return {
              ...uplink,
              status: 'syncing' as const,
              lastSync: new Date()
            }
          }
        }
        return uplink
      }))
    }

    const interval = setInterval(syncUplinks, 10000) // Check every 10 seconds
    return () => clearInterval(interval)
  }, [])

  const filteredTasks = useMemo(() => {
    return tasks.filter(task => {
      if (selectedProject !== 'all' && task.project !== selectedProject) return false
      if (filterStatus !== 'all' && task.status !== filterStatus) return false
      if (searchQuery && !task.title.toLowerCase().includes(searchQuery.toLowerCase())) return false
      return true
    })
  }, [tasks, selectedProject, filterStatus, searchQuery])

  const createTask = useCallback(() => {
    if (!newTask.title) return

    const task: Task = {
      id: `task-${Date.now()}`,
      title: newTask.title,
      description: newTask.description,
      status: newTask.status || 'todo',
      priority: newTask.priority || 'medium',
      assignees: newTask.assignees || [],
      project: newTask.project || projects[0]?.id,
      tags: newTask.tags || [],
      dueDate: newTask.dueDate,
      progress: newTask.progress || 0,
      createdBy: 'current-user',
      createdAt: new Date(),
      updatedAt: new Date(),
      comments: [],
      attachments: [],
      dependencies: []
    }

    setTasks(prev => [...prev, task])
    setShowNewTaskDialog(false)
    setNewTask({
      title: '',
      description: '',
      priority: 'medium',
      status: 'todo',
      assignees: [],
      project: selectedProject === 'all' ? projects[0]?.id : selectedProject,
      tags: [],
      progress: 0
    })

    // Simulate real-time update
    const update: RealtimeUpdate = {
      type: 'task_create',
      userId: 'current-user',
      timestamp: new Date(),
      data: { taskId: task.id, title: task.title }
    }
    setRealtimeUpdates(prev => [update, ...prev.slice(0, 9)])
  }, [newTask, projects, selectedProject])

  const updateTaskStatus = useCallback((taskId: string, status: Task['status']) => {
    setTasks(prev => prev.map(task => 
      task.id === taskId 
        ? { ...task, status, updatedAt: new Date() }
        : task
    ))
    
    // Simulate real-time update
    const update: RealtimeUpdate = {
      type: 'task_update',
      userId: 'current-user',
      timestamp: new Date(),
      data: { taskId, status }
    }
    setRealtimeUpdates(prev => [update, ...prev.slice(0, 9)])
  }, [])

  const getStatusColor = (status: Task['status']) => {
    switch (status) {
      case 'todo': return 'bg-gray-500'
      case 'in-progress': return 'bg-blue-500'
      case 'review': return 'bg-yellow-500'
      case 'done': return 'bg-green-500'
      case 'blocked': return 'bg-red-500'
      default: return 'bg-gray-500'
    }
  }

  const getPriorityColor = (priority: Task['priority']) => {
    switch (priority) {
      case 'low': return 'text-gray-500'
      case 'medium': return 'text-blue-500'
      case 'high': return 'text-orange-500'
      case 'urgent': return 'text-red-500'
      default: return 'text-gray-500'
    }
  }

  const getUplinkStatusIcon = (status: UplinkConnection['status']) => {
    switch (status) {
      case 'connected': return <div className="w-2 h-2 bg-green-500 rounded-full" />
      case 'syncing': return <div className="w-2 h-2 bg-blue-500 rounded-full animate-pulse" />
      case 'error': return <div className="w-2 h-2 bg-red-500 rounded-full" />
      default: return <div className="w-2 h-2 bg-gray-500 rounded-full" />
    }
  }

  const getUplinkTypeIcon = (type: UplinkConnection['type']) => {
    switch (type) {
      case '01-ai': return <Bot className="w-4 h-4 text-purple-500" />
      case 'github': return <GitBranch className="w-4 h-4 text-gray-900" />
      case 'slack': return <MessageSquare className="w-4 h-4 text-purple-600" />
      case 'discord': return <MessageSquare className="w-4 h-4 text-indigo-600" />
      case 'linear': return <Activity className="w-4 h-4 text-blue-600" />
      case 'notion': return <Database className="w-4 h-4 text-gray-700" />
      case 'jira': return <Flag className="w-4 h-4 text-blue-700" />
      default: return <Network className="w-4 h-4 text-gray-500" />
    }
  }

  const DraggableTask: React.FC<{ task: Task }> = ({ task }) => {
    const controls = useDragControls()

    return (
      <motion.div
        drag
        dragControls={controls}
        dragMomentum={false}
        whileDrag={{ scale: 1.02, rotate: 2 }}
        className="group"
      >
        <Card className="hover:shadow-md transition-all duration-200 cursor-pointer">
          <CardContent className="p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3 flex-1 min-w-0">
                <GripVertical 
                  className="w-4 h-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity cursor-grab mt-1"
                  onPointerDown={(e) => controls.start(e)}
                />
                
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-2">
                    <Badge 
                      variant="secondary"
                      className={cn("text-xs", getStatusColor(task.status))}
                    >
                      {task.status}
                    </Badge>
                    <Flag className={cn("w-3 h-3", getPriorityColor(task.priority))} />
                    {task.uplink && (
                      <div className="flex items-center gap-1">
                        {getUplinkTypeIcon(task.uplink.type)}
                        {getUplinkStatusIcon(task.uplink.status)}
                      </div>
                    )}
                  </div>
                  
                  <h4 className="font-medium text-sm mb-1 line-clamp-2">{task.title}</h4>
                  
                  {task.description && (
                    <p className="text-xs text-muted-foreground mb-2 line-clamp-2">
                      {task.description}
                    </p>
                  )}
                  
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      {task.assignees.length > 0 && (
                        <div className="flex -space-x-2">
                          {task.assignees.slice(0, 3).map(assigneeId => {
                            const member = teamMembers.find(m => m.id === assigneeId)
                            return member ? (
                              <Avatar key={assigneeId} className="w-6 h-6 border-2 border-background">
                                <AvatarImage src={member.avatar} />
                                <AvatarFallback className="text-xs">
                                  {member.name.split(' ').map(n => n[0]).join('')}
                                </AvatarFallback>
                              </Avatar>
                            ) : null
                          })}
                          {task.assignees.length > 3 && (
                            <div className="w-6 h-6 rounded-full bg-muted border-2 border-background flex items-center justify-center">
                              <span className="text-xs">+{task.assignees.length - 3}</span>
                            </div>
                          )}
                        </div>
                      )}
                      
                      {task.dueDate && (
                        <div className={cn(
                          "flex items-center gap-1 text-xs",
                          task.dueDate < new Date() ? "text-red-500" : "text-muted-foreground"
                        )}>
                          <Clock className="w-3 h-3" />
                          {format(task.dueDate, 'MMM dd')}
                        </div>
                      )}
                    </div>
                    
                    <div className="flex items-center gap-1">
                      {task.comments.length > 0 && (
                        <Badge variant="outline" className="text-xs">
                          <MessageSquare className="w-3 h-3 mr-1" />
                          {task.comments.length}
                        </Badge>
                      )}
                      
                      {task.progress > 0 && (
                        <Badge variant="outline" className="text-xs">
                          {task.progress}%
                        </Badge>
                      )}
                    </div>
                  </div>
                </div>
              </div>
              
              <Button
                variant="ghost"
                size="sm"
                className="h-6 w-6 p-0 opacity-0 group-hover:opacity-100"
              >
                <MoreHorizontal className="w-4 h-4" />
              </Button>
            </div>
          </CardContent>
        </Card>
      </motion.div>
    )
  }

  return (
    <div className={cn("h-full flex flex-col", className)}>
      {/* Header */}
      <div className="p-6 border-b">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-2xl font-bold tracking-tight flex items-center gap-2">
              <Users className="w-6 h-6 text-primary" />
              Team Planner
            </h2>
            <p className="text-muted-foreground">
              Collaborative task management with real-time uplinks
            </p>
          </div>
          
          <div className="flex items-center gap-2">
            <Badge variant="outline" className="text-xs">
              <Activity className="w-3 h-3 mr-1" />
              {realtimeUpdates.length} recent updates
            </Badge>
            
            <Button onClick={() => setShowNewTaskDialog(true)}>
              <Plus className="w-4 h-4 mr-2" />
              New Task
            </Button>
          </div>
        </div>
        
        {/* Filters */}
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <Search className="w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Search tasks..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-64"
            />
          </div>
          
          <Select value={selectedProject} onValueChange={setSelectedProject}>
            <SelectTrigger className="w-48">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Projects</SelectItem>
              {projects.map(project => (
                <SelectItem key={project.id} value={project.id}>
                  <div className="flex items-center gap-2">
                    <div 
                      className="w-3 h-3 rounded-full" 
                      style={{ backgroundColor: project.color }}
                    />
                    {project.name}
                  </div>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          
          <Select value={filterStatus} onValueChange={setFilterStatus}>
            <SelectTrigger className="w-32">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Status</SelectItem>
              <SelectItem value="todo">To Do</SelectItem>
              <SelectItem value="in-progress">In Progress</SelectItem>
              <SelectItem value="review">Review</SelectItem>
              <SelectItem value="done">Done</SelectItem>
              <SelectItem value="blocked">Blocked</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>
      
      {/* Main Content */}
      <div className="flex-1 overflow-hidden">
        <Tabs value={currentView} onValueChange={(v: any) => setCurrentView(v)} className="h-full">
          <div className="px-6 pt-4">
            <TabsList className="grid w-full max-w-md grid-cols-5">
              <TabsTrigger value="tasks">Tasks</TabsTrigger>
              <TabsTrigger value="calendar">Calendar</TabsTrigger>
              <TabsTrigger value="team">Team</TabsTrigger>
              <TabsTrigger value="projects">Projects</TabsTrigger>
              <TabsTrigger value="uplinks">Uplinks</TabsTrigger>
            </TabsList>
          </div>
          
          {/* Tasks View */}
          <TabsContent value="tasks" className="flex-1 overflow-hidden m-0">
            <div className="grid grid-cols-5 gap-6 p-6 h-full">
              {/* Task Columns */}
              {(['todo', 'in-progress', 'review', 'done', 'blocked'] as const).map(status => (
                <div key={status} className="flex flex-col">
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-2">
                      <div className={cn("w-3 h-3 rounded-full", getStatusColor(status))} />
                      <h3 className="font-medium capitalize">
                        {status.replace('-', ' ')}
                      </h3>
                    </div>
                    <Badge variant="outline" className="text-xs">
                      {filteredTasks.filter(t => t.status === status).length}
                    </Badge>
                  </div>
                  
                  <ScrollArea className="flex-1">
                    <div className="space-y-3 pr-4">
                      <AnimatePresence>
                        {filteredTasks
                          .filter(task => task.status === status)
                          .map(task => (
                            <motion.div
                              key={task.id}
                              initial={{ opacity: 0, y: 20 }}
                              animate={{ opacity: 1, y: 0 }}
                              exit={{ opacity: 0, x: -20 }}
                            >
                              <DraggableTask task={task} />
                            </motion.div>
                          ))
                        }
                      </AnimatePresence>
                      
                      {/* Drop zone for empty columns */}
                      {filteredTasks.filter(t => t.status === status).length === 0 && (
                        <div className="border-2 border-dashed border-muted rounded-lg p-8 text-center text-muted-foreground">
                          <Circle className="w-8 h-8 mx-auto mb-2" />
                          <p className="text-sm">No {status.replace('-', ' ')} tasks</p>
                        </div>
                      )}
                    </div>
                  </ScrollArea>
                </div>
              ))}
            </div>
          </TabsContent>
          
          {/* Uplinks View */}
          <TabsContent value="uplinks" className="flex-1 overflow-hidden m-0 p-6">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {uplinks.map(uplink => (
                <Card key={uplink.id} className="hover:shadow-md transition-shadow">
                  <CardHeader className="pb-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        {getUplinkTypeIcon(uplink.type)}
                        <CardTitle className="text-lg">{uplink.name}</CardTitle>
                      </div>
                      <div className="flex items-center gap-2">
                        {getUplinkStatusIcon(uplink.status)}
                        <Badge 
                          variant={uplink.status === 'connected' ? 'default' : 'secondary'}
                          className="text-xs"
                        >
                          {uplink.status}
                        </Badge>
                      </div>
                    </div>
                  </CardHeader>
                  
                  <CardContent>
                    <div className="space-y-3">
                      <div className="grid grid-cols-2 gap-4 text-sm">
                        <div>
                          <Label className="text-xs text-muted-foreground">Type</Label>
                          <p className="capitalize">{uplink.type}</p>
                        </div>
                        <div>
                          <Label className="text-xs text-muted-foreground">Sync</Label>
                          <p>{uplink.syncInterval}m</p>
                        </div>
                        <div>
                          <Label className="text-xs text-muted-foreground">Last Sync</Label>
                          <p className="text-xs">{format(uplink.lastSync, 'MMM dd, HH:mm')}</p>
                        </div>
                        <div>
                          <Label className="text-xs text-muted-foreground">Direction</Label>
                          <div className="flex items-center gap-1 text-xs">
                            {uplink.bidirectional ? (
                              <>
                                <TrendingUp className="w-3 h-3" />
                                Bi-directional
                              </>
                            ) : (
                              <>
                                <Activity className="w-3 h-3" />
                                One-way
                              </>
                            )}
                          </div>
                        </div>
                      </div>
                      
                      <div className="flex items-center justify-between pt-2">
                        <div className="flex items-center gap-2">
                          <Switch 
                            checked={uplink.autoSync} 
                            size="sm"
                            onChange={() => {
                              setUplinks(prev => prev.map(u => 
                                u.id === uplink.id 
                                  ? { ...u, autoSync: !u.autoSync }
                                  : u
                              ))
                            }}
                          />
                          <Label className="text-xs">Auto Sync</Label>
                        </div>
                        
                        <Button variant="outline" size="sm">
                          <Settings className="w-3 h-3 mr-1" />
                          Configure
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
              
              {/* Add New Uplink Card */}
              <Card 
                className="border-dashed border-2 hover:border-primary/50 cursor-pointer transition-colors"
                onClick={() => setShowUplinkDialog(true)}
              >
                <CardContent className="flex flex-col items-center justify-center h-full p-8">
                  <Plus className="w-8 h-8 text-muted-foreground mb-2" />
                  <p className="text-sm text-muted-foreground">Add New Uplink</p>
                </CardContent>
              </Card>
            </div>
          </TabsContent>
          
          {/* Team View */}
          <TabsContent value="team" className="flex-1 overflow-hidden m-0 p-6">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {teamMembers.map(member => (
                <Card key={member.id} className="hover:shadow-md transition-shadow">
                  <CardContent className="p-6">
                    <div className="flex items-center gap-4">
                      <div className="relative">
                        <Avatar className="w-12 h-12">
                          <AvatarImage src={member.avatar} />
                          <AvatarFallback>
                            {member.name.split(' ').map(n => n[0]).join('')}
                          </AvatarFallback>
                        </Avatar>
                        <div className={cn(
                          "absolute -bottom-1 -right-1 w-4 h-4 rounded-full border-2 border-background",
                          member.status === 'online' && 'bg-green-500',
                          member.status === 'away' && 'bg-yellow-500',
                          member.status === 'busy' && 'bg-red-500',
                          member.status === 'offline' && 'bg-gray-500'
                        )} />
                      </div>
                      
                      <div className="flex-1 min-w-0">
                        <h4 className="font-medium truncate">{member.name}</h4>
                        <p className="text-sm text-muted-foreground truncate">{member.email}</p>
                        <div className="flex items-center gap-2 mt-2">
                          <Badge variant="outline" className="text-xs">
                            {member.role}
                          </Badge>
                          <Badge variant="secondary" className="text-xs capitalize">
                            {member.status}
                          </Badge>
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </TabsContent>
        </Tabs>
      </div>
      
      {/* New Task Dialog */}
      <Dialog open={showNewTaskDialog} onOpenChange={setShowNewTaskDialog}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Create New Task</DialogTitle>
            <DialogDescription>
              Add a new task to your team's workflow
            </DialogDescription>
          </DialogHeader>
          
          <div className="grid gap-4 py-4">
            <div className="grid grid-cols-4 items-center gap-4">
              <Label htmlFor="task-title" className="text-right">Title</Label>
              <Input
                id="task-title"
                value={newTask.title}
                onChange={(e) => setNewTask(prev => ({ ...prev, title: e.target.value }))}
                className="col-span-3"
                placeholder="Enter task title..."
              />
            </div>
            
            <div className="grid grid-cols-4 items-start gap-4">
              <Label htmlFor="task-description" className="text-right mt-2">Description</Label>
              <Textarea
                id="task-description"
                value={newTask.description}
                onChange={(e) => setNewTask(prev => ({ ...prev, description: e.target.value }))}
                className="col-span-3"
                placeholder="Optional description..."
                rows={3}
              />
            </div>
            
            <div className="grid grid-cols-2 gap-4">
              <div className="grid grid-cols-4 items-center gap-4">
                <Label className="text-right">Priority</Label>
                <Select 
                  value={newTask.priority} 
                  onValueChange={(value: any) => setNewTask(prev => ({ ...prev, priority: value }))}
                >
                  <SelectTrigger className="col-span-3">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="low">Low</SelectItem>
                    <SelectItem value="medium">Medium</SelectItem>
                    <SelectItem value="high">High</SelectItem>
                    <SelectItem value="urgent">Urgent</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              
              <div className="grid grid-cols-4 items-center gap-4">
                <Label className="text-right">Project</Label>
                <Select 
                  value={newTask.project} 
                  onValueChange={(value) => setNewTask(prev => ({ ...prev, project: value }))}
                >
                  <SelectTrigger className="col-span-3">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {projects.map(project => (
                      <SelectItem key={project.id} value={project.id}>
                        {project.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>
          
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowNewTaskDialog(false)}>
              Cancel
            </Button>
            <Button onClick={createTask} disabled={!newTask.title}>
              Create Task
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

export default TeamPlannerDashboard