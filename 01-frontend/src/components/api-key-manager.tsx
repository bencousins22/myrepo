import { useState, useEffect } from "react"
import { invoke } from "@tauri-apps/api/core"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog"
import { Key, Plus, Trash2, Eye, EyeOff, Copy, CheckCircle } from "lucide-react"
import { toast } from "@/components/ui/use-toast"

interface ApiKeyEntry {
  id: string
  name: string
  provider: string
  key: string
  created_at: string
  last_used?: string
  is_active: boolean
}

const PROVIDERS = [
  "OpenAI",
  "Anthropic",
  "Google",
  "Azure",
  "ElevenLabs",
  "Deepgram",
  "Other"
]

export function ApiKeyManager() {
  const [apiKeys, setApiKeys] = useState<ApiKeyEntry[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [showAddDialog, setShowAddDialog] = useState(false)
  const [visibleKeys, setVisibleKeys] = useState<Set<string>>(new Set())
  const [copiedKey, setCopiedKey] = useState<string | null>(null)

  // Form state
  const [newKeyName, setNewKeyName] = useState("")
  const [newKeyProvider, setNewKeyProvider] = useState("")
  const [newKeyValue, setNewKeyValue] = useState("")

  useEffect(() => {
    loadApiKeys()
  }, [])

  const loadApiKeys = async () => {
    try {
      const keys = await invoke<ApiKeyEntry[]>("get_api_keys")
      setApiKeys(keys)
    } catch (_error) {
      toast({
        title: "Error",
        description: `Failed to load API keys: ${_error}`,
        variant: "destructive"
      })
    } finally {
      setIsLoading(false)
    }
  }

  const validateApiKey = (key: string): boolean => {
    // Basic validation for API key format
    const minLength = 10
    const maxLength = 200
    const allowedChars = /^[a-zA-Z0-9_\-]+$/

    if (key.length < minLength || key.length > maxLength) {
      return false
    }

    // Check for common insecure patterns
    if (key.includes(' ') || key.includes('\n') || key.includes('\t')) {
      return false
    }

    // Allow alphanumeric, hyphens, and underscores
    return allowedChars.test(key)
  }

  const sanitizeInput = (input: string): string => {
    // Remove any potentially harmful characters and trim whitespace
    return input.trim().replace(/[<>\"'&]/g, '')
  }

  const handleAddKey = async () => {
    const sanitizedName = sanitizeInput(newKeyName)
    const sanitizedProvider = sanitizeInput(newKeyProvider)
    const sanitizedKey = sanitizeInput(newKeyValue)

    if (!sanitizedName || !sanitizedProvider || !sanitizedKey) {
      toast({
        title: "Validation Error",
        description: "Please fill in all required fields",
        variant: "destructive"
      })
      return
    }

    if (sanitizedName.length < 3 || sanitizedName.length > 50) {
      toast({
        title: "Validation Error",
        description: "Key name must be between 3 and 50 characters",
        variant: "destructive"
      })
      return
    }

    if (!validateApiKey(sanitizedKey)) {
      toast({
        title: "Validation Error",
        description: "API key format is invalid. Please check the key and try again.",
        variant: "destructive"
      })
      return
    }

    try {
      await invoke("save_api_key", {
        name: sanitizedName,
        provider: sanitizedProvider,
        key: sanitizedKey
      })

      toast({
        title: "Success",
        description: `API key "${newKeyName}" saved successfully`
      })

      // Reset form
      setNewKeyName("")
      setNewKeyProvider("")
      setNewKeyValue("")
      setShowAddDialog(false)

      // Reload keys
      await loadApiKeys()
    } catch (_error) {
      toast({
        title: "Error",
        description: `Failed to save API key: ${_error}`,
        variant: "destructive"
      })
    }
  }

  const handleDeleteKey = async (keyId: string, keyName: string) => {
    try {
      await invoke("delete_api_key", { key_id: keyId })

      toast({
        title: "Success",
        description: `API key "${keyName}" deleted successfully`
      })

      // Reload keys
      await loadApiKeys()
    } catch (_error) {
      toast({
        title: "Error",
        description: `Failed to delete API key: ${_error}`,
        variant: "destructive"
      })
    }
  }

  const toggleKeyVisibility = (keyId: string) => {
    const newVisibleKeys = new Set(visibleKeys)
    if (newVisibleKeys.has(keyId)) {
      newVisibleKeys.delete(keyId)
    } else {
      newVisibleKeys.add(keyId)
    }
    setVisibleKeys(newVisibleKeys)
  }

  const copyToClipboard = async (text: string, keyId: string) => {
    try {
      await navigator.clipboard.writeText(text)
      setCopiedKey(keyId)
      setTimeout(() => setCopiedKey(null), 2000)

      toast({
        title: "Copied",
        description: "API key copied to clipboard"
      })
    } catch (_error) {
      toast({
        title: "Error",
        description: "Failed to copy to clipboard",
        variant: "destructive"
      })
    }
  }

  const maskApiKey = (key: string) => {
    if (key.length <= 8) return key
    return `${key.substring(0, 4)}...${key.substring(key.length - 4)}`
  }

  if (isLoading) {
    return (
      <Card>
        <CardContent className="p-6">
          <div className="flex items-center justify-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
            <span className="ml-2">Loading API keys...</span>
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Key className="w-5 h-5" />
            <CardTitle>API Key Management</CardTitle>
          </div>
          <Dialog open={showAddDialog} onOpenChange={setShowAddDialog}>
            <DialogTrigger asChild>
              <Button size="sm">
                <Plus className="w-4 h-4 mr-2" />
                Add Key
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Add New API Key</DialogTitle>
              </DialogHeader>
              <div className="space-y-4">
                <div>
                  <Label htmlFor="key-name">Key Name</Label>
                  <Input
                    id="key-name"
                    placeholder="e.g., OpenAI Production Key"
                    value={newKeyName}
                    onChange={(e) => setNewKeyName(e.target.value)}
                  />
                </div>
                <div>
                  <Label htmlFor="key-provider">Provider</Label>
                  <Select value={newKeyProvider} onValueChange={setNewKeyProvider}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select provider" />
                    </SelectTrigger>
                    <SelectContent>
                      {PROVIDERS.map((provider) => (
                        <SelectItem key={provider} value={provider}>
                          {provider}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label htmlFor="key-value">API Key</Label>
                  <Input
                    id="key-value"
                    type="password"
                    placeholder="Enter your API key"
                    value={newKeyValue}
                    onChange={(e) => setNewKeyValue(e.target.value)}
                  />
                </div>
                <div className="flex justify-end gap-2">
                  <Button variant="outline" onClick={() => setShowAddDialog(false)}>
                    Cancel
                  </Button>
                  <Button onClick={handleAddKey}>
                    Save Key
                  </Button>
                </div>
              </div>
            </DialogContent>
          </Dialog>
        </div>
      </CardHeader>
      <CardContent>
        {apiKeys.length === 0 ? (
          <div className="text-center py-8">
            <Key className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
            <p className="text-muted-foreground">No API keys stored yet</p>
            <p className="text-sm text-muted-foreground mt-2">
              Add your API keys to securely store and manage them
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {apiKeys.map((keyEntry) => (
              <div
                key={keyEntry.id}
                className="flex items-center justify-between p-4 border rounded-lg"
              >
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-2">
                    <h4 className="font-medium">{keyEntry.name}</h4>
                    <Badge variant="outline">{keyEntry.provider}</Badge>
                    {keyEntry.is_active && (
                      <Badge variant="default" className="bg-green-500">
                        <CheckCircle className="w-3 h-3 mr-1" />
                        Active
                      </Badge>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <code className="text-sm bg-muted px-2 py-1 rounded font-mono">
                      {visibleKeys.has(keyEntry.id) ? keyEntry.key : maskApiKey(keyEntry.key)}
                    </code>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => toggleKeyVisibility(keyEntry.id)}
                    >
                      {visibleKeys.has(keyEntry.id) ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => copyToClipboard(keyEntry.key, keyEntry.id)}
                    >
                      {copiedKey === keyEntry.id ? (
                        <CheckCircle className="w-4 h-4 text-green-500" />
                      ) : (
                        <Copy className="w-4 h-4" />
                      )}
                    </Button>
                  </div>
                  <div className="text-xs text-muted-foreground mt-2">
                    Created: {new Date(parseInt(keyEntry.created_at) * 1000).toLocaleDateString()}
                    {keyEntry.last_used && (
                      <span className="ml-4">
                        Last used: {new Date(parseInt(keyEntry.last_used) * 1000).toLocaleDateString()}
                      </span>
                    )}
                  </div>
                </div>
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button size="sm" variant="ghost" className="text-destructive hover:text-destructive">
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Delete API Key</AlertDialogTitle>
                      <AlertDialogDescription>
                        Are you sure you want to delete the API key &quot;{keyEntry.name}&quot;?
                        This action cannot be undone.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Cancel</AlertDialogCancel>
                      <AlertDialogAction
                        onClick={() => handleDeleteKey(keyEntry.id, keyEntry.name)}
                        className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                      >
                        Delete
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
