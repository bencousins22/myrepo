import React, { createContext, useContext, useCallback, useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { toast as sonnerToast } from '@/components/ui/use-toast'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  X,
  CheckCircle,
  AlertTriangle,
  AlertCircle,
  Info,
  Bell,
  BellOff,
  Settings,
  Clock,
  ExternalLink,
  Zap,
  Activity,
  Cpu,
  Database,
  Network,
  Shield,
  Terminal,
  Brain,
  Smartphone
} from 'lucide-react'
import { cn } from '@/lib/utils'

export type NotificationType = 'success' | 'warning' | 'error' | 'info' | 'system'

export interface NotificationAction {
  label: string
  action: () => void | Promise<void>
  variant?: 'default' | 'outline' | 'secondary'
}

export interface Notification {
  id: string
  type: NotificationType
  title: string
  message?: string
  category?: string
  icon?: React.ReactNode
  actions?: NotificationAction[]
  persistent?: boolean
  timestamp?: number
  metadata?: Record<string, any>
  priority?: 'low' | 'normal' | 'high' | 'critical'
  source?: string
  autoClose?: boolean
  duration?: number
}

interface NotificationContextValue {
  notifications: Notification[]
  notify: (notification: Omit<Notification, 'id' | 'timestamp'>) => string
  dismiss: (id: string) => void
  dismissAll: () => void
  markAsRead: (id: string) => void
  getUnreadCount: () => number
  isPaused: boolean
  setPaused: (paused: boolean) => void
}

const NotificationContext = createContext<NotificationContextValue | null>(null)

export const useNotifications = () => {
  const context = useContext(NotificationContext)
  if (!context) {
    throw new Error('useNotifications must be used within NotificationProvider')
  }
  return context
}

interface NotificationProviderProps {
  children: React.ReactNode
  maxNotifications?: number
  defaultDuration?: number
}

export const NotificationProvider: React.FC<NotificationProviderProps> = ({
  children,
  maxNotifications = 5,
  defaultDuration = 5000
}) => {
  const [notifications, setNotifications] = useState<Notification[]>([])
  const [isPaused, setIsPaused] = useState(false)

  const notify = useCallback((notification: Omit<Notification, 'id' | 'timestamp'>) => {
    const id = `notification-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`
    const timestamp = Date.now()
    
    const newNotification: Notification = {
      id,
      timestamp,
      autoClose: notification.autoClose ?? true,
      duration: notification.duration ?? defaultDuration,
      priority: notification.priority ?? 'normal',
      ...notification
    }

    setNotifications(prev => {
      const updated = [newNotification, ...prev].slice(0, maxNotifications)
      return updated
    })

    // Auto-dismiss if not persistent and autoClose is true
    if (!notification.persistent && newNotification.autoClose) {
      setTimeout(() => {
        dismiss(id)
      }, newNotification.duration)
    }

    // Also show in toast for immediate feedback
    const getToastVariant = (type: NotificationType) => {
      switch (type) {
        case 'error': return 'destructive'
        case 'success': return 'default'
        case 'warning': return 'default'
        case 'info': return 'default'
        case 'system': return 'default'
        default: return 'default'
      }
    }

    sonnerToast({
      title: notification.title,
      description: notification.message,
      variant: getToastVariant(notification.type) as any,
    })

    return id
  }, [maxNotifications, defaultDuration])

  const dismiss = useCallback((id: string) => {
    setNotifications(prev => prev.filter(n => n.id !== id))
  }, [])

  const dismissAll = useCallback(() => {
    setNotifications([])
  }, [])

  const markAsRead = useCallback((id: string) => {
    setNotifications(prev => 
      prev.map(n => n.id === id ? { ...n, unread: false } : n)
    )
  }, [])

  const getUnreadCount = useCallback(() => {
    return notifications.filter(n => n.unread !== false).length
  }, [notifications])

  const setPaused = useCallback((paused: boolean) => {
    setIsPaused(paused)
  }, [])

  return (
    <NotificationContext.Provider
      value={{
        notifications,
        notify,
        dismiss,
        dismissAll,
        markAsRead,
        getUnreadCount,
        isPaused,
        setPaused
      }}
    >
      {children}
      <NotificationDisplay />
    </NotificationContext.Provider>
  )
}

const NotificationDisplay: React.FC = () => {
  const { notifications, dismiss, markAsRead, isPaused } = useNotifications()

  const getIcon = (type: NotificationType, customIcon?: React.ReactNode) => {
    if (customIcon) return customIcon

    switch (type) {
      case 'success':
        return <CheckCircle className="w-5 h-5 text-green-500" />
      case 'warning':
        return <AlertTriangle className="w-5 h-5 text-yellow-500" />
      case 'error':
        return <AlertCircle className="w-5 h-5 text-red-500" />
      case 'info':
        return <Info className="w-5 h-5 text-blue-500" />
      case 'system':
        return <Activity className="w-5 h-5 text-purple-500" />
      default:
        return <Bell className="w-5 h-5" />
    }
  }

  const getPriorityColor = (priority: Notification['priority']) => {
    switch (priority) {
      case 'critical': return 'border-l-red-500 bg-red-500/5'
      case 'high': return 'border-l-orange-500 bg-orange-500/5'
      case 'normal': return 'border-l-blue-500 bg-blue-500/5'
      case 'low': return 'border-l-gray-500 bg-gray-500/5'
      default: return 'border-l-blue-500 bg-blue-500/5'
    }
  }

  const getCategoryIcon = (category?: string) => {
    switch (category) {
      case 'server': return <Network className="w-4 h-4" />
      case 'ai': return <Brain className="w-4 h-4" />
      case 'security': return <Shield className="w-4 h-4" />
      case 'terminal': return <Terminal className="w-4 h-4" />
      case 'mobile': return <Smartphone className="w-4 h-4" />
      case 'system': return <Cpu className="w-4 h-4" />
      case 'database': return <Database className="w-4 h-4" />
      default: return null
    }
  }

  const formatTimestamp = (timestamp: number) => {
    const now = Date.now()
    const diff = now - timestamp
    
    if (diff < 60000) return 'Just now'
    if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`
    if (diff < 86400000) return `${Math.floor(diff / 3600000)}h ago`
    return new Date(timestamp).toLocaleDateString()
  }

  return (
    <div className="fixed top-4 right-4 z-50 pointer-events-none">
      <div className="flex flex-col gap-2 max-w-sm">
        <AnimatePresence>
          {notifications.slice(0, 3).map((notification, index) => (
            <motion.div
              key={notification.id}
              initial={{ opacity: 0, x: 300, scale: 0.95 }}
              animate={{ 
                opacity: 1, 
                x: 0, 
                scale: 1,
                transition: { 
                  duration: 0.4, 
                  ease: "easeOut",
                  delay: index * 0.1 
                }
              }}
              exit={{ 
                opacity: 0, 
                x: 300, 
                scale: 0.95,
                transition: { duration: 0.2 }
              }}
              whileHover={{ scale: 1.02 }}
              className="pointer-events-auto"
            >
              <div
                className={cn(
                  "bg-background/95 backdrop-blur-lg border border-gray-300 rounded-lg shadow-lg p-4 max-w-sm",
                  "border-l-4",
                  getPriorityColor(notification.priority)
                )}
                onMouseEnter={() => markAsRead(notification.id)}
              >
                <div className="flex items-start gap-3">
                  <div className="flex-shrink-0 mt-0.5">
                    {getIcon(notification.type, notification.icon)}
                  </div>
                  
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <h4 className="text-sm font-medium text-foreground line-clamp-1">
                        {notification.title}
                      </h4>
                      
                      <div className="flex items-center gap-2">
                        {notification.category && (
                          <div className="flex items-center gap-1">
                            {getCategoryIcon(notification.category)}
                            <Badge variant="secondary" className="text-xs">
                              {notification.category}
                            </Badge>
                          </div>
                        )}
                        
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-6 w-6 p-0 hover:bg-muted"
                          onClick={() => dismiss(notification.id)}
                        >
                          <X className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>

                    {notification.message && (
                      <p className="text-sm text-muted-foreground mb-2 line-clamp-2">
                        {notification.message}
                      </p>
                    )}

                    {notification.actions && notification.actions.length > 0 && (
                      <div className="flex gap-2 mb-2">
                        {notification.actions.map((action, actionIndex) => (
                          <Button
                            key={actionIndex}
                            variant={action.variant || "outline"}
                            size="sm"
                            className="text-xs h-7"
                            onClick={() => {
                              action.action()
                              if (!notification.persistent) {
                                dismiss(notification.id)
                              }
                            }}
                          >
                            {action.label}
                          </Button>
                        ))}
                      </div>
                    )}

                    <div className="flex items-center justify-between text-xs text-muted-foreground">
                      <div className="flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {formatTimestamp(notification.timestamp || Date.now())}
                      </div>
                      
                      {notification.source && (
                        <div className="flex items-center gap-1">
                          <span>from {notification.source}</span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
        
        {notifications.length > 3 && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="pointer-events-auto"
          >
            <div className="bg-background/80 backdrop-blur border rounded-lg p-2 text-center">
              <p className="text-xs text-muted-foreground">
                +{notifications.length - 3} more notifications
              </p>
            </div>
          </motion.div>
        )}
      </div>
    </div>
  )
}

// Hook for creating system notifications
export const useSystemNotifications = () => {
  const { notify } = useNotifications()

  const notifyServerStatus = useCallback((running: boolean, url?: string) => {
    notify({
      type: running ? 'success' : 'warning',
      title: running ? 'Server Started' : 'Server Stopped',
      message: running ? `AI server is now running at ${url}` : 'AI server has been stopped',
      category: 'server',
      icon: running ? <Zap className="w-5 h-5 text-green-500" /> : <Activity className="w-5 h-5 text-orange-500" />,
      actions: running ? [
        {
          label: 'Open Terminal',
          action: () => window.dispatchEvent(new CustomEvent('app:navigate', { detail: { tab: 'terminal' } }))
        },
        {
          label: 'Copy URL',
          action: async () => {
            if (url) await navigator.clipboard.writeText(url)
          },
          variant: 'outline'
        }
      ] : [
        {
          label: 'Restart Server',
          action: () => window.dispatchEvent(new CustomEvent('app:restart-server'))
        }
      ],
      priority: 'high'
    })
  }, [notify])

  const notifyError = useCallback((title: string, error: Error | string, source?: string) => {
    notify({
      type: 'error',
      title,
      message: typeof error === 'string' ? error : error.message,
      category: 'system',
      source,
      persistent: true,
      priority: 'high',
      actions: [
        {
          label: 'View Logs',
          action: () => window.dispatchEvent(new CustomEvent('app:navigate', { detail: { tab: 'terminal' } }))
        },
        {
          label: 'Report Issue',
          action: () => window.open('https://github.com/your-repo/issues', '_blank'),
          variant: 'outline'
        }
      ]
    })
  }, [notify])

  const notifyUpdate = useCallback((version: string, features: string[]) => {
    notify({
      type: 'info',
      title: 'Update Available',
      message: `Version ${version} is ready to install`,
      category: 'system',
      persistent: true,
      priority: 'normal',
      actions: [
        {
          label: 'Install Now',
          action: () => window.dispatchEvent(new CustomEvent('app:install-update'))
        },
        {
          label: 'View Changes',
          action: () => window.open('/changelog', '_blank'),
          variant: 'outline'
        }
      ]
    })
  }, [notify])

  const notifyMobileConnection = useCallback((connected: boolean, deviceName?: string) => {
    notify({
      type: connected ? 'success' : 'info',
      title: connected ? 'Mobile Device Connected' : 'Mobile Device Disconnected',
      message: connected ? `${deviceName} connected successfully` : 'Mobile device has disconnected',
      category: 'mobile',
      icon: <Smartphone className="w-5 h-5" />,
      priority: 'normal'
    })
  }, [notify])

  const notifySecurityAlert = useCallback((title: string, description: string, severity: 'low' | 'medium' | 'high' | 'critical') => {
    notify({
      type: severity === 'critical' || severity === 'high' ? 'error' : 'warning',
      title,
      message: description,
      category: 'security',
      icon: <Shield className="w-5 h-5 text-red-500" />,
      persistent: severity === 'critical',
      priority: severity === 'critical' ? 'critical' : severity === 'high' ? 'high' : 'normal',
      actions: [
        {
          label: 'View Details',
          action: () => window.dispatchEvent(new CustomEvent('app:navigate', { detail: { tab: 'monitoring' } }))
        },
        {
          label: 'Security Settings',
          action: () => window.dispatchEvent(new CustomEvent('app:navigate', { detail: { tab: 'settings' } })),
          variant: 'outline'
        }
      ]
    })
  }, [notify])

  return {
    notifyServerStatus,
    notifyError,
    notifyUpdate,
    notifyMobileConnection,
    notifySecurityAlert
  }
}

export default NotificationProvider