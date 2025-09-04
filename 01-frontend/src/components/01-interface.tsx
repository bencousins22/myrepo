import { useState, useRef } from "react"
import { invoke } from "@tauri-apps/api/core"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { Textarea } from "@/components/ui/textarea"
import { Switch } from "@/components/ui/switch"
import { Mic, MicOff, Settings, QrCode, Play, Square, Wifi } from "lucide-react"
import { toast } from "@/components/ui/use-toast"
import { ServerDiscoveryDialog } from "./server-discovery-dialog"
import { ServerInfo } from "@/services/server-discovery"

interface ServerStatus {
  running: boolean
  url: string
  livekitUrl?: string
  qrCode?: string
}

interface ConnectionConfig {
  serverHost: string
  serverPort: number
  expose: boolean
  qr: boolean
  multimodal: boolean
  gpt5: boolean
  profile: string
}

export function ZeroOneInterface() {
  const [serverStatus, setServerStatus] = useState<ServerStatus>({
    running: false,
    url: ""
  })
  const [config, setConfig] = useState<ConnectionConfig>({
    serverHost: "0.0.0.0",
    serverPort: 10101,
    expose: false,
    qr: false,
    multimodal: false,
    gpt5: false,
    profile: "default.py"
  })
  const [isRecording, setIsRecording] = useState(false)
  const [conversation, setConversation] = useState<Array<{role: 'user' | 'assistant', content: string}>>([])
  const [currentMessage, setCurrentMessage] = useState("")
  const wsRef = useRef<WebSocket | null>(null)
  const [isServerDiscoveryOpen, setIsServerDiscoveryOpen] = useState(false)
  const [connectedExternalServer, setConnectedExternalServer] = useState<ServerInfo | null>(null)

  const startServer = async () => {
    try {
      const serverConfig = {
        server_host: config.serverHost,
        server_port: config.serverPort,
        expose: config.expose,
        qr: config.qr,
        multimodal: config.multimodal,
        gpt5: config.gpt5,
        profile: config.profile
      }
      
      const result = await invoke<{running: boolean, url: string, livekit_url?: string}>('start_01_server', { config: serverConfig })
      
      setServerStatus({
        running: result.running,
        url: result.url,
        livekitUrl: result.livekit_url
      })
      
      toast({
        title: "Server Started",
        description: `01 server is running at ${result.url}`
      })
      
      // Connect WebSocket for real-time communication
      if (result.livekit_url) {
        connectWebSocket(result.url)
      }
      
    } catch (error) {
      toast({
        title: "Error",
        description: `Failed to start 01 server: ${error}`,
        variant: "destructive"
      })
    }
  }

  const stopServer = async () => {
    try {
      await invoke('stop_01_server')
      
      if (wsRef.current) {
        wsRef.current.close()
      }
      
      setServerStatus({ running: false, url: "" })
      toast({
        title: "Server Stopped",
        description: "01 server has been stopped"
      })
    } catch (error) {
      toast({
        title: "Error",
        description: `Failed to stop server: ${error}`,
        variant: "destructive"
      })
    }
  }

  const connectWebSocket = (serverUrl: string) => {
    const wsUrl = serverUrl.replace('http', 'ws')
    wsRef.current = new WebSocket(`${wsUrl}/ws`)
    
    wsRef.current.onopen = () => {
      console.log('WebSocket connected')
    }
    
    wsRef.current.onmessage = (event) => {
      const data = JSON.parse(event.data)
      if (data.role === 'assistant') {
        setConversation(prev => [...prev, { role: 'assistant', content: data.content }])
      }
    }
    
    wsRef.current.onclose = () => {
      console.log('WebSocket disconnected')
    }
  }

  const sendMessage = async () => {
    if (!currentMessage.trim()) return
    
    const userMessage = { role: 'user' as const, content: currentMessage }
    setConversation(prev => [...prev, userMessage])
    
    try {
      // Send message to 01 server via Tauri command
      const response = await invoke<string>('send_message_to_server', { message: currentMessage })
      
      if (wsRef.current) {
        wsRef.current.send(JSON.stringify({
          type: 'message',
          content: currentMessage
        }))
      }
      
      setCurrentMessage("")
    } catch (error) {
      toast({
        title: "Error",
        description: `Failed to send message: ${error}`,
        variant: "destructive"
      })
    }
  }

  const toggleRecording = async () => {
    if (!isRecording) {
      // Start audio recording
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
        // Here you would implement WebRTC or WebSocket audio streaming
        setIsRecording(true)
        toast({
          title: "Recording Started",
          description: "Speak now, your voice will be sent to 01"
        })
      } catch (error) {
        toast({
          title: "Microphone Error",
          description: "Unable to access microphone",
          variant: "destructive"
        })
      }
    } else {
      // Stop recording
      setIsRecording(false)
      toast({
        title: "Recording Stopped",
        description: "Processing your voice input..."
      })
    }
  }

  const generateQRCode = () => {
    if (serverStatus.running) {
      const qrData = JSON.stringify({
        livekit_server: serverStatus.livekitUrl || serverStatus.url
      })
      // Here you would generate actual QR code
      setServerStatus(prev => ({ ...prev, qrCode: qrData }))
      toast({
        title: "QR Code Generated",
        description: "QR code contains connection information"
      })
    }
  }

  const handleExternalServerConnection = (server: ServerInfo) => {
    setConnectedExternalServer(server)
    toast({
      title: "External Server Connected",
      description: `Connected to ${server.name} via QR discovery`
    })
  }

  return (
    <div className="container mx-auto p-4 space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold">01 Voice Interface</h1>
        <div className="flex items-center gap-2">
          <Button
            onClick={() => setIsServerDiscoveryOpen(true)}
            variant="outline"
            size="sm"
            className="flex items-center gap-2"
          >
            <QrCode className="w-4 h-4" />
            Discover Servers
          </Button>
          <Badge variant={serverStatus.running || connectedExternalServer ? "default" : "secondary"}>
            {serverStatus.running ? "Running" : connectedExternalServer ? "Connected" : "Stopped"}
          </Badge>
        </div>
      </div>

      {/* Server Configuration */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Settings className="w-5 h-5" />
            Server Configuration
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label htmlFor="serverHost">Server Host</Label>
              <Input
                id="serverHost"
                value={config.serverHost}
                onChange={(e) => setConfig(prev => ({ ...prev, serverHost: e.target.value }))}
                disabled={serverStatus.running}
              />
            </div>
            <div>
              <Label htmlFor="serverPort">Server Port</Label>
              <Input
                id="serverPort"
                type="number"
                value={config.serverPort}
                onChange={(e) => setConfig(prev => ({ ...prev, serverPort: parseInt(e.target.value) }))}
                disabled={serverStatus.running}
              />
            </div>
          </div>
          
          <div className="grid grid-cols-2 gap-4">
            <div className="flex items-center space-x-2">
              <Switch
                id="expose"
                checked={config.expose}
                onCheckedChange={(checked) => setConfig(prev => ({ ...prev, expose: checked }))}
                disabled={serverStatus.running}
              />
              <Label htmlFor="expose">Expose to Internet</Label>
            </div>
            <div className="flex items-center space-x-2">
              <Switch
                id="qr"
                checked={config.qr}
                onCheckedChange={(checked) => setConfig(prev => ({ ...prev, qr: checked }))}
                disabled={serverStatus.running}
              />
              <Label htmlFor="qr">Show QR Code</Label>
            </div>
          </div>
          
          <div className="grid grid-cols-2 gap-4">
            <div className="flex items-center space-x-2">
              <Switch
                id="multimodal"
                checked={config.multimodal}
                onCheckedChange={(checked) => setConfig(prev => ({ 
                  ...prev, 
                  multimodal: checked,
                  gpt5: checked ? prev.gpt5 : false 
                }))}
                disabled={serverStatus.running}
              />
              <Label htmlFor="multimodal">Multimodal Mode</Label>
            </div>
            <div className="flex items-center space-x-2">
              <Switch
                id="gpt5"
                checked={config.gpt5}
                onCheckedChange={(checked) => setConfig(prev => ({ 
                  ...prev, 
                  gpt5: checked,
                  multimodal: checked ? true : prev.multimodal
                }))}
                disabled={serverStatus.running || !config.multimodal}
              />
              <Label htmlFor="gpt5">GPT-5 Enhanced</Label>
            </div>
          </div>

          <div className="flex gap-2">
            <Button
              onClick={serverStatus.running ? stopServer : startServer}
              variant={serverStatus.running ? "destructive" : "default"}
              className="flex items-center gap-2"
            >
              {serverStatus.running ? <Square className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              {serverStatus.running ? "Stop Server" : "Start Server"}
            </Button>
            
            {serverStatus.running && config.qr && (
              <Button onClick={generateQRCode} variant="outline" className="flex items-center gap-2">
                <QrCode className="w-4 h-4" />
                Generate QR
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      {serverStatus.running && (
        <>
          {/* Voice Interface */}
          <Card>
            <CardHeader>
              <CardTitle>Voice Interface</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-center">
                <Button
                  onClick={toggleRecording}
                  variant={isRecording ? "destructive" : "default"}
                  size="lg"
                  className="rounded-full w-24 h-24 flex items-center justify-center"
                >
                  {isRecording ? <MicOff className="w-8 h-8" /> : <Mic className="w-8 h-8" />}
                </Button>
              </div>
              <p className="text-center text-muted-foreground">
                {isRecording ? "Listening... Speak now" : "Click to start voice recording"}
              </p>
            </CardContent>
          </Card>

          {/* Text Interface */}
          <Card>
            <CardHeader>
              <CardTitle>Text Interface</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex gap-2">
                <Input
                  placeholder="Type your message to 01..."
                  value={currentMessage}
                  onChange={(e) => setCurrentMessage(e.target.value)}
                  onKeyPress={(e) => e.key === 'Enter' && sendMessage()}
                />
                <Button onClick={sendMessage}>Send</Button>
              </div>
            </CardContent>
          </Card>

          {/* Conversation History */}
          <Card>
            <CardHeader>
              <CardTitle>Conversation</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4 max-h-96 overflow-y-auto">
                {conversation.length === 0 ? (
                  <p className="text-muted-foreground text-center">Start a conversation with 01...</p>
                ) : (
                  conversation.map((message, index) => (
                    <div
                      key={index}
                      className={`p-3 rounded-lg ${
                        message.role === 'user'
                          ? 'bg-primary text-primary-foreground ml-12'
                          : 'bg-muted mr-12'
                      }`}
                    >
                      <p className="text-sm font-medium mb-1">
                        {message.role === 'user' ? 'You' : '01 Assistant'}
                      </p>
                      <p>{message.content}</p>
                    </div>
                  ))
                )}
              </div>
            </CardContent>
          </Card>

          {/* Connection Info */}
          <Card>
            <CardHeader>
              <CardTitle>Connection Information</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <div>
                <Label>Server URL</Label>
                <Input value={serverStatus.url} readOnly />
              </div>
              {serverStatus.livekitUrl && (
                <div>
                  <Label>LiveKit WebSocket URL</Label>
                  <Input value={serverStatus.livekitUrl} readOnly />
                </div>
              )}
              {serverStatus.qrCode && (
                <div>
                  <Label>QR Code Data</Label>
                  <Textarea value={serverStatus.qrCode} readOnly rows={3} />
                </div>
              )}
            </CardContent>
          </Card>
        </>
      )}

      {/* External Server Connection Info */}
      {connectedExternalServer && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Wifi className="w-5 h-5" />
              Connected External Server
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <div className="flex items-center justify-between p-3 bg-green-50 dark:bg-green-950 rounded-lg border border-green-200 dark:border-green-800">
              <div>
                <h4 className="font-medium text-green-800 dark:text-green-200">{connectedExternalServer.name}</h4>
                <p className="text-sm text-green-600 dark:text-green-400">{connectedExternalServer.url}</p>
              </div>
              <div className="flex items-center gap-2">
                <Badge className="bg-green-100 text-green-800">{connectedExternalServer.type}</Badge>
                <Button
                  onClick={() => setConnectedExternalServer(null)}
                  variant="outline"
                  size="sm"
                >
                  Disconnect
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Server Discovery Dialog */}
      <ServerDiscoveryDialog
        isOpen={isServerDiscoveryOpen}
        onOpenChange={setIsServerDiscoveryOpen}
        onServerConnected={handleExternalServerConnection}
      />
    </div>
  )
}