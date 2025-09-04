import { useState, useEffect } from "react"
import { 
  Dialog, 
  DialogContent, 
  DialogDescription, 
  DialogHeader, 
  DialogTitle, 
  DialogTrigger 
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent } from "@/components/ui/card"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { 
  QrCode, 
  Server, 
  Plus, 
  Wifi,
  CheckCircle2,
  AlertTriangle,
  Settings
} from "lucide-react"
import { QRScanner } from "./qr-scanner"
import { ServerList } from "./server-list"
import { ManualServerInput } from "./manual-server-input"
import { LiveKitConnection } from "./livekit-connection"
import { ServerInfo } from "@/services/server-discovery"
import { ServerDiscoveryService } from "@/services/server-discovery"
import { ServerStorageService } from "@/services/server-storage"
import { toast } from "@/components/ui/use-toast"

interface ServerDiscoveryDialogProps {
  isOpen?: boolean
  onOpenChange?: (open: boolean) => void
  onServerConnected?: (server: ServerInfo) => void
  children?: React.ReactNode
}

export function ServerDiscoveryDialog({ 
  isOpen, 
  onOpenChange, 
  onServerConnected,
  children 
}: ServerDiscoveryDialogProps) {
  const [activeTab, setActiveTab] = useState("scan")
  const [isScanning, setIsScanning] = useState(false)
  const [selectedServer, setSelectedServer] = useState<ServerInfo | null>(null)
  const [connectionMode, setConnectionMode] = useState<'preview' | 'connecting'>('preview')
  const [savedServers, setSavedServers] = useState<ServerInfo[]>([])

  // Load saved servers on mount
  useEffect(() => {
    refreshSavedServers()
  }, [])

  const refreshSavedServers = () => {
    const servers = ServerStorageService.getAllServers()
    setSavedServers(servers)
  }

  // Handle QR code detection
  const handleQRCodeDetected = async (qrData: string) => {
    try {
      const serverInfo = ServerDiscoveryService.parseQRCodeData(qrData)
      
      if (!serverInfo) {
        toast({
          title: "Invalid QR Code",
          description: "The QR code doesn't contain valid server information",
          variant: "destructive"
        })
        return
      }

      // Stop scanning after successful detection
      setIsScanning(false)
      
      // Validate the server
      const isValid = await ServerDiscoveryService.validateServer(serverInfo)
      
      if (isValid) {
        // Save server and set as selected
        ServerStorageService.saveServer(serverInfo)
        setSelectedServer(serverInfo)
        refreshSavedServers()
        
        // Switch to connection tab
        setActiveTab("connect")
        
        toast({
          title: "Server Discovered",
          description: `Found ${serverInfo.name} - ready to connect!`
        })
      } else {
        toast({
          title: "Server Unreachable",
          description: `Found ${serverInfo.name} but it's not currently reachable`,
          variant: "destructive"
        })
        
        // Still save it for later use
        ServerStorageService.saveServer(serverInfo)
        refreshSavedServers()
      }
    } catch (error) {
      console.error('QR code processing error:', error)
      toast({
        title: "Error",
        description: "Failed to process QR code data",
        variant: "destructive"
      })
    }
  }

  // Handle manual server addition
  const handleServerAdded = (serverInfo: ServerInfo) => {
    ServerStorageService.saveServer(serverInfo)
    setSelectedServer(serverInfo)
    refreshSavedServers()
    setActiveTab("connect")
  }

  // Handle server selection from list
  const handleServerSelection = (serverInfo: ServerInfo) => {
    setSelectedServer(serverInfo)
    setActiveTab("connect")
  }

  // Handle successful connection
  const handleConnectionSuccess = (serverInfo: ServerInfo) => {
    onServerConnected?.(serverInfo)
    onOpenChange?.(false)
    
    toast({
      title: "Connected Successfully",
      description: `Connected to ${serverInfo.name}`
    })
  }

  // Get connection statistics
  const getConnectionStats = () => {
    const stats = ServerStorageService.getServerStats()
    return {
      total: stats.total,
      online: stats.reachable,
      offline: stats.unreachable
    }
  }

  const stats = getConnectionStats()

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      {children && (
        <DialogTrigger asChild>
          {children}
        </DialogTrigger>
      )}
      <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <QrCode className="w-6 h-6" />
            Server Discovery & Connection
          </DialogTitle>
          <DialogDescription>
            Scan QR codes to automatically discover servers, add servers manually, or connect to saved servers.
          </DialogDescription>
        </DialogHeader>

        {/* Connection Statistics */}
        <div className="flex gap-2 mb-4">
          <Badge variant="outline" className="flex items-center gap-1">
            <Server className="w-3 h-3" />
            {stats.total} Saved
          </Badge>
          <Badge className="bg-green-100 text-green-800 flex items-center gap-1">
            <CheckCircle2 className="w-3 h-3" />
            {stats.online} Online
          </Badge>
          <Badge variant="destructive" className="flex items-center gap-1">
            <AlertTriangle className="w-3 h-3" />
            {stats.offline} Offline
          </Badge>
        </div>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="scan" className="flex items-center gap-2">
              <QrCode className="w-4 h-4" />
              Scan QR
            </TabsTrigger>
            <TabsTrigger value="servers" className="flex items-center gap-2">
              <Server className="w-4 h-4" />
              Servers ({savedServers.length})
            </TabsTrigger>
            <TabsTrigger value="manual" className="flex items-center gap-2">
              <Plus className="w-4 h-4" />
              Add Manual
            </TabsTrigger>
            <TabsTrigger value="connect" className="flex items-center gap-2" disabled={!selectedServer}>
              <Wifi className="w-4 h-4" />
              Connect
            </TabsTrigger>
          </TabsList>

          <TabsContent value="scan" className="space-y-4">
            <QRScanner
              onQRCodeDetected={handleQRCodeDetected}
              isScanning={isScanning}
              onStartScan={() => setIsScanning(true)}
              onStopScan={() => setIsScanning(false)}
            />
            
            <Alert>
              <QrCode className="h-4 w-4" />
              <AlertDescription>
                Generate a QR code from your server by running it with the <code>--qr</code> flag: 
                <br />
                <code className="mt-1 block bg-gray-100 dark:bg-gray-800 p-1 rounded">
                  python main.py --server livekit --qr
                </code>
              </AlertDescription>
            </Alert>
          </TabsContent>

          <TabsContent value="servers" className="space-y-4">
            <ServerList
              onSelectServer={handleServerSelection}
              selectedServerId={selectedServer?.id}
              maxItems={15}
            />
            
            {savedServers.length === 0 && (
              <Card>
                <CardContent className="flex flex-col items-center justify-center h-32 text-center">
                  <Server className="w-8 h-8 text-gray-400 mb-2" />
                  <p className="text-sm text-gray-600">No saved servers</p>
                  <p className="text-xs text-gray-400">Scan a QR code or add a server manually</p>
                </CardContent>
              </Card>
            )}
          </TabsContent>

          <TabsContent value="manual" className="space-y-4">
            <ManualServerInput onServerAdded={handleServerAdded} />
          </TabsContent>

          <TabsContent value="connect" className="space-y-4">
            {selectedServer ? (
              <div className="space-y-4">
                {/* Server Preview */}
                <Card>
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between mb-2">
                      <h3 className="font-semibold">{selectedServer.name}</h3>
                      <Badge variant={selectedServer.isReachable ? "default" : "secondary"}>
                        {selectedServer.type}
                      </Badge>
                    </div>
                    <p className="text-sm text-gray-600">{selectedServer.url}</p>
                    {selectedServer.livekitUrl && (
                      <p className="text-xs text-gray-500 mt-1">
                        LiveKit: {selectedServer.livekitUrl}
                      </p>
                    )}
                  </CardContent>
                </Card>

                {/* Connection Component */}
                {selectedServer.type === 'livekit' ? (
                  <LiveKitConnection
                    serverInfo={selectedServer}
                    onDisconnect={() => {
                      setSelectedServer(null)
                      setActiveTab("servers")
                    }}
                    autoConnect={false}
                  />
                ) : (
                  <Card>
                    <CardContent className="p-4">
                      <div className="text-center">
                        <Settings className="w-8 h-8 mx-auto mb-2 text-gray-400" />
                        <h3 className="font-semibold mb-2">Light Server Connection</h3>
                        <p className="text-sm text-gray-600 mb-4">
                          This server supports text and voice communication.
                        </p>
                        <Button 
                          onClick={() => handleConnectionSuccess(selectedServer)}
                          className="flex items-center gap-2"
                        >
                          <Wifi className="w-4 h-4" />
                          Connect to {selectedServer.name}
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                )}
              </div>
            ) : (
              <Card>
                <CardContent className="flex flex-col items-center justify-center h-32 text-center">
                  <Wifi className="w-8 h-8 text-gray-400 mb-2" />
                  <p className="text-sm text-gray-600">No server selected</p>
                  <p className="text-xs text-gray-400">Choose a server from the other tabs</p>
                </CardContent>
              </Card>
            )}
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  )
}

export default ServerDiscoveryDialog