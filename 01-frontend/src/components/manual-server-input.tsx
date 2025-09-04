import { useState } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { 
  Plus, 
  AlertCircle, 
  CheckCircle2, 
  Globe,
  RefreshCw
} from "lucide-react"
import { ServerInfo } from "@/services/server-discovery"
import { ServerDiscoveryService } from "@/services/server-discovery"
import { toast } from "@/components/ui/use-toast"

interface ManualServerInputProps {
  onServerAdded: (server: ServerInfo) => void
}

interface ServerInputForm {
  url: string
  name: string
  type: 'livekit' | 'light'
}

export function ManualServerInput({ onServerAdded }: ManualServerInputProps) {
  const [form, setForm] = useState<ServerInputForm>({
    url: '',
    name: '',
    type: 'light'
  })
  const [isValidating, setIsValidating] = useState(false)
  const [validationResult, setValidationResult] = useState<{
    isValid: boolean
    message: string
    server?: ServerInfo
  } | null>(null)

  const updateForm = (updates: Partial<ServerInputForm>) => {
    setForm(prev => ({ ...prev, ...updates }))
    setValidationResult(null) // Clear validation when form changes
  }

  const validateAndPreview = async () => {
    if (!form.url.trim()) {
      setValidationResult({
        isValid: false,
        message: 'Please enter a server URL'
      })
      return
    }

    setIsValidating(true)
    
    try {
      // Parse the manual URL input
      const parsedServer = ServerDiscoveryService.parseManualServerURL(form.url)
      
      if (!parsedServer) {
        setValidationResult({
          isValid: false,
          message: 'Invalid URL format. Please check your input.'
        })
        return
      }

      // Update server with form data
      const serverToValidate: ServerInfo = {
        ...parsedServer,
        name: form.name.trim() || parsedServer.name,
        type: form.type
      }

      // Test server connection
      const isReachable = await ServerDiscoveryService.validateServer(serverToValidate)
      
      if (isReachable) {
        // Try to get server capabilities
        const serverWithCapabilities = await ServerDiscoveryService.getServerCapabilities(serverToValidate)
        
        setValidationResult({
          isValid: true,
          message: 'Server is reachable and ready to connect!',
          server: serverWithCapabilities
        })
      } else {
        setValidationResult({
          isValid: false,
          message: 'Server is not reachable. Please check the URL and try again.',
          server: serverToValidate
        })
      }
    } catch (error) {
      console.error('Validation error:', error)
      setValidationResult({
        isValid: false,
        message: `Validation failed: ${error instanceof Error ? error.message : 'Unknown error'}`
      })
    } finally {
      setIsValidating(false)
    }
  }

  const addServer = () => {
    if (validationResult?.server) {
      onServerAdded(validationResult.server)
      
      // Reset form
      setForm({ url: '', name: '', type: 'light' })
      setValidationResult(null)
      
      toast({
        title: "Server Added",
        description: `${validationResult.server.name} has been added to your saved servers`
      })
    }
  }

  const getValidationIcon = () => {
    if (isValidating) {
      return <RefreshCw className="w-4 h-4 animate-spin text-blue-500" />
    }
    
    if (validationResult) {
      return validationResult.isValid 
        ? <CheckCircle2 className="w-4 h-4 text-green-500" />
        : <AlertCircle className="w-4 h-4 text-red-500" />
    }
    
    return null
  }

  const isFormValid = form.url.trim().length > 0
  const canAddServer = validationResult?.isValid && validationResult?.server

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Plus className="w-5 h-5" />
          Add Server Manually
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="serverUrl">Server URL</Label>
          <Input
            id="serverUrl"
            type="url"
            placeholder="http://192.168.1.100:10101 or example.com:8080"
            value={form.url}
            onChange={(e) => updateForm({ url: e.target.value })}
            className={validationResult ? (
              validationResult.isValid 
                ? 'border-green-500 focus:border-green-500' 
                : 'border-red-500 focus:border-red-500'
            ) : ''}
          />
          <p className="text-xs text-gray-500">
            Enter the full URL including protocol (http:// or https://) or just the domain and port
          </p>
        </div>

        <div className="space-y-2">
          <Label htmlFor="serverName">Display Name (Optional)</Label>
          <Input
            id="serverName"
            placeholder="My Server"
            value={form.name}
            onChange={(e) => updateForm({ name: e.target.value })}
          />
          <p className="text-xs text-gray-500">
            Leave empty to use the server hostname as the name
          </p>
        </div>

        <div className="space-y-2">
          <Label htmlFor="serverType">Server Type</Label>
          <Select value={form.type} onValueChange={(value: 'livekit' | 'light') => updateForm({ type: value })}>
            <SelectTrigger>
              <SelectValue placeholder="Select server type" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="light">Light Server (Text & Voice)</SelectItem>
              <SelectItem value="livekit">LiveKit Server (Full Video Chat)</SelectItem>
            </SelectContent>
          </Select>
          <p className="text-xs text-gray-500">
            Choose the type that matches your server configuration
          </p>
        </div>

        {validationResult && (
          <Alert variant={validationResult.isValid ? "default" : "destructive"}>
            {getValidationIcon()}
            <AlertDescription className="ml-2">
              {validationResult.message}
              {validationResult.server && (
                <div className="mt-2 text-sm">
                  <strong>Preview:</strong>
                  <div className="ml-2">
                    <div>Name: {validationResult.server.name}</div>
                    <div>URL: {validationResult.server.url}</div>
                    <div>Type: {validationResult.server.type}</div>
                    {validationResult.server.metadata?.features && (
                      <div>Features: {validationResult.server.metadata.features.join(', ')}</div>
                    )}
                  </div>
                </div>
              )}
            </AlertDescription>
          </Alert>
        )}

        <div className="flex gap-2">
          <Button
            onClick={validateAndPreview}
            disabled={!isFormValid || isValidating}
            variant="outline"
            className="flex items-center gap-2"
          >
            <Globe className="w-4 h-4" />
            {isValidating ? 'Testing...' : 'Test Connection'}
          </Button>
          
          <Button
            onClick={addServer}
            disabled={!canAddServer}
            className="flex items-center gap-2"
          >
            <Plus className="w-4 h-4" />
            Add Server
          </Button>
        </div>

        <div className="mt-4 p-3 bg-gray-50 dark:bg-gray-900 rounded-lg">
          <h4 className="text-sm font-medium mb-2">Common URL Formats:</h4>
          <ul className="text-xs text-gray-600 dark:text-gray-400 space-y-1">
            <li>• <code>http://192.168.1.100:10101</code> - Local server</li>
            <li>• <code>https://myserver.com:8080</code> - Remote server with SSL</li>
            <li>• <code>localhost:3000</code> - Development server</li>
            <li>• <code>ws://example.com/livekit</code> - WebSocket endpoint</li>
          </ul>
        </div>
      </CardContent>
    </Card>
  )
}

export default ManualServerInput