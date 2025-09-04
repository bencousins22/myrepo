import { useState, useEffect } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { 
  Server, 
  CheckCircle2, 
  XCircle, 
  Clock, 
  Trash2, 
  RefreshCw,
  Wifi,
  WifiOff
} from "lucide-react"
import { ServerInfo } from "@/services/server-discovery"
import { ServerStorageService } from "@/services/server-storage"
import { ServerDiscoveryService } from "@/services/server-discovery"
import { toast } from "@/components/ui/use-toast"

interface ServerListProps {
  onSelectServer: (server: ServerInfo) => void
  selectedServerId?: string
  showRecentOnly?: boolean
  maxItems?: number
}

export function ServerList({ 
  onSelectServer, 
  selectedServerId, 
  showRecentOnly = false, 
  maxItems = 10 
}: ServerListProps) {
  const [servers, setServers] = useState<ServerInfo[]>([])
  const [loading, setLoading] = useState(true)
  const [testingConnections, setTestingConnections] = useState<Set<string>>(new Set())

  const loadServers = () => {
    try {
      const allServers = showRecentOnly 
        ? ServerStorageService.getRecentServers(maxItems)
        : ServerStorageService.getAllServers().slice(0, maxItems)
      
      setServers(allServers)
    } catch (error) {
      console.error('Failed to load servers:', error)
      toast({
        title: "Error",
        description: "Failed to load saved servers",
        variant: "destructive"
      })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadServers()
  }, [showRecentOnly, maxItems])

  const testServerConnection = async (server: ServerInfo) => {
    setTestingConnections(prev => new Set(prev).add(server.id))
    
    try {
      const isReachable = await ServerDiscoveryService.testServerConnection(server.url)
      
      // Update server status in storage
      ServerStorageService.updateServerStatus(server.id, isReachable)
      
      // Update local state
      setServers(prev => prev.map(s => 
        s.id === server.id 
          ? { ...s, isReachable, lastConnected: isReachable ? new Date() : s.lastConnected }
          : s
      ))
      
      toast({
        title: isReachable ? "Server Online" : "Server Offline",
        description: isReachable 
          ? `Successfully connected to ${server.name}`
          : `Could not reach ${server.name}`,
        variant: isReachable ? "default" : "destructive"
      })
    } catch (error) {
      console.error('Connection test failed:', error)
      toast({
        title: "Connection Test Failed",
        description: `Error testing connection to ${server.name}`,
        variant: "destructive"
      })
    } finally {
      setTestingConnections(prev => {
        const newSet = new Set(prev)
        newSet.delete(server.id)
        return newSet
      })
    }
  }

  const removeServer = (server: ServerInfo) => {
    try {
      ServerStorageService.removeServer(server.id)
      setServers(prev => prev.filter(s => s.id !== server.id))
      toast({
        title: "Server Removed",
        description: `${server.name} has been removed from your saved servers`
      })
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to remove server",
        variant: "destructive"
      })
    }
  }

  const refreshAllConnections = async () => {
    setLoading(true)
    try {
      const testPromises = servers.map(server => 
        ServerDiscoveryService.testServerConnection(server.url)
          .then(isReachable => ({ ...server, isReachable }))
      )
      
      const updatedServers = await Promise.all(testPromises)
      
      // Update storage and local state
      updatedServers.forEach(server => {
        ServerStorageService.updateServerStatus(server.id, server.isReachable || false)
      })
      
      setServers(updatedServers)
      
      toast({
        title: "Connections Refreshed",
        description: `Tested ${servers.length} servers`
      })
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to refresh connections",
        variant: "destructive"
      })
    } finally {
      setLoading(false)
    }
  }

  const formatLastConnected = (date?: Date): string => {
    if (!date) return 'Never'
    
    const now = new Date()
    const diffMs = now.getTime() - date.getTime()
    const diffMinutes = Math.floor(diffMs / 60000)
    const diffHours = Math.floor(diffMinutes / 60)
    const diffDays = Math.floor(diffHours / 24)
    
    if (diffMinutes < 1) return 'Just now'
    if (diffMinutes < 60) return `${diffMinutes}m ago`
    if (diffHours < 24) return `${diffHours}h ago`
    if (diffDays < 7) return `${diffDays}d ago`
    
    return date.toLocaleDateString()
  }

  const getServerStatusIcon = (server: ServerInfo) => {
    if (testingConnections.has(server.id)) {
      return <RefreshCw className="w-4 h-4 animate-spin text-blue-500" />
    }
    
    if (server.isReachable === true) {
      return <CheckCircle2 className="w-4 h-4 text-green-500" />
    } else if (server.isReachable === false) {
      return <XCircle className="w-4 h-4 text-red-500" />
    } else {
      return <Server className="w-4 h-4 text-gray-400" />
    }
  }

  const getServerStatusBadge = (server: ServerInfo) => {
    if (server.isReachable === true) {
      return <Badge variant="success" className="bg-green-100 text-green-800">Online</Badge>
    } else if (server.isReachable === false) {
      return <Badge variant="destructive">Offline</Badge>
    } else {
      return <Badge variant="secondary">Unknown</Badge>
    }
  }

  if (loading && servers.length === 0) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center h-32">
          <RefreshCw className="w-6 h-6 animate-spin" />
        </CardContent>
      </Card>
    )
  }

  if (servers.length === 0) {
    return (
      <Alert>
        <Server className="h-4 w-4" />
        <AlertDescription>
          No saved servers found. Scan a QR code or add a server manually to get started.
        </AlertDescription>
      </Alert>
    )
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <Server className="w-5 h-5" />
            {showRecentOnly ? 'Recent Servers' : 'Saved Servers'}
          </CardTitle>
          <Button 
            variant="outline" 
            size="sm" 
            onClick={refreshAllConnections}
            disabled={loading}
            className="flex items-center gap-1"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        <div className="space-y-3">
          {servers.map((server) => (
            <div 
              key={server.id}
              className={`p-3 border rounded-lg transition-colors cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-800 ${
                selectedServerId === server.id 
                  ? 'border-blue-500 bg-blue-50 dark:bg-blue-950' 
                  : 'border-gray-200 dark:border-gray-700'
              }`}
              onClick={() => onSelectServer(server)}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  {getServerStatusIcon(server)}
                  <div>
                    <h4 className="font-medium">{server.name}</h4>
                    <p className="text-sm text-gray-600 dark:text-gray-400">{server.url}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {getServerStatusBadge(server)}
                  <Badge variant="outline" className="text-xs">
                    {server.type}
                  </Badge>
                </div>
              </div>
              
              <div className="mt-2 flex items-center justify-between">
                <div className="flex items-center gap-4 text-xs text-gray-500">
                  <span className="flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    {formatLastConnected(server.lastConnected)}
                  </span>
                  {server.livekitUrl && (
                    <span className="flex items-center gap-1">
                      <Wifi className="w-3 h-3" />
                      LiveKit
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-1">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={(e) => {
                      e.stopPropagation()
                      testServerConnection(server)
                    }}
                    disabled={testingConnections.has(server.id)}
                    className="h-6 w-6 p-0"
                  >
                    {testingConnections.has(server.id) ? (
                      <RefreshCw className="w-3 h-3 animate-spin" />
                    ) : (
                      <Wifi className="w-3 h-3" />
                    )}
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={(e) => {
                      e.stopPropagation()
                      removeServer(server)
                    }}
                    className="h-6 w-6 p-0 text-red-500 hover:text-red-700"
                  >
                    <Trash2 className="w-3 h-3" />
                  </Button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  )
}

export default ServerList