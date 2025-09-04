/**
 * QR Server Integration Example
 * Shows how to integrate the server discovery system with existing components
 */

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { QrCode, Server, Wifi, Settings } from "lucide-react"
import { ServerDiscoveryDialog } from "./server-discovery-dialog"
import { ServerInfo } from "@/services/server-discovery"
import { ServerStorageService } from "@/services/server-storage"
import { toast } from "@/components/ui/use-toast"

export function QRServerIntegration() {
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [connectedServer, setConnectedServer] = useState<ServerInfo | null>(null)
  const [recentServers, setRecentServers] = useState<ServerInfo[]>([])

  // Load recent servers on mount
  useEffect(() => {
    const recent = ServerStorageService.getRecentServers(3)
    setRecentServers(recent)
  }, [])

  const handleServerConnected = (server: ServerInfo) => {
    setConnectedServer(server)
    
    // Refresh recent servers
    const recent = ServerStorageService.getRecentServers(3)
    setRecentServers(recent)
    
    // Here you would typically update your application state
    // and redirect to the video chat or main interface
    
    toast({
      title: "Server Connected",
      description: `Successfully connected to ${server.name}. Ready for video chat!`
    })
  }

  const disconnectServer = () => {
    setConnectedServer(null)
    toast({
      title: "Disconnected",
      description: "Disconnected from server"
    })
  }

  const connectToRecentServer = (server: ServerInfo) => {
    handleServerConnected(server)
  }

  return (
    <div className="space-y-6">
      {/* Main Connection Card */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <QrCode className="w-5 h-5" />
            Server Connection
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {connectedServer ? (
            // Connected State
            <div className="space-y-4">
              <div className="flex items-center justify-between p-4 bg-green-50 dark:bg-green-950 rounded-lg border border-green-200 dark:border-green-800">
                <div className="flex items-center gap-3">
                  <div className="w-3 h-3 bg-green-500 rounded-full animate-pulse"></div>
                  <div>
                    <h3 className="font-semibold text-green-800 dark:text-green-200">
                      Connected to {connectedServer.name}
                    </h3>
                    <p className="text-sm text-green-600 dark:text-green-400">
                      {connectedServer.url}
                    </p>
                  </div>
                </div>
                <Badge className="bg-green-100 text-green-800">
                  {connectedServer.type}
                </Badge>
              </div>
              
              <div className="flex gap-2">
                <Button 
                  onClick={() => {
                    // Navigate to video chat or main interface
                    console.log('Navigate to video chat with:', connectedServer)
                  }}
                  className="flex items-center gap-2"
                >
                  <Wifi className="w-4 h-4" />
                  {connectedServer.type === 'livekit' ? 'Start Video Chat' : 'Open Interface'}
                </Button>
                
                <Button 
                  onClick={disconnectServer}
                  variant="outline"
                >
                  Disconnect
                </Button>
                
                <Button 
                  onClick={() => setIsDialogOpen(true)}
                  variant="outline"
                  className="flex items-center gap-2"
                >
                  <Settings className="w-4 h-4" />
                  Server Settings
                </Button>
              </div>
            </div>
          ) : (
            // Disconnected State
            <div className="space-y-4">
              <div className="text-center py-8">
                <Server className="w-12 h-12 mx-auto mb-4 text-gray-400" />
                <h3 className="text-lg font-semibold mb-2">No Server Connected</h3>
                <p className="text-gray-600 mb-4">
                  Connect to a server to start using video chat and AI features
                </p>
              </div>
              
              <div className="flex justify-center">
                <Button 
                  onClick={() => setIsDialogOpen(true)}
                  className="flex items-center gap-2"
                >
                  <QrCode className="w-4 h-4" />
                  Discover & Connect to Server
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Recent Servers */}
      {recentServers.length > 0 && !connectedServer && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Recent Servers</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid gap-3">
              {recentServers.map((server) => (
                <div 
                  key={server.id}
                  className="flex items-center justify-between p-3 border rounded-lg hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <div className={`w-2 h-2 rounded-full ${
                      server.isReachable ? 'bg-green-500' : 'bg-gray-400'
                    }`}></div>
                    <div>
                      <h4 className="font-medium">{server.name}</h4>
                      <p className="text-sm text-gray-600">{server.url}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant="outline">{server.type}</Badge>
                    <Button 
                      onClick={() => connectToRecentServer(server)}
                      size="sm"
                      variant="outline"
                    >
                      Connect
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Server Discovery Dialog */}
      <ServerDiscoveryDialog
        isOpen={isDialogOpen}
        onOpenChange={setIsDialogOpen}
        onServerConnected={handleServerConnected}
      />
    </div>
  )
}

export default QRServerIntegration