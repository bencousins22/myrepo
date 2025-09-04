import { useState, useEffect } from "react"
import { invoke } from "@tauri-apps/api/core"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Separator } from "@/components/ui/separator"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import {
  FileText,
  Edit3,
  Save,
  X,
  Brain,
  Settings,
  AlertCircle
} from "lucide-react"
import { toast } from "@/components/ui/use-toast"

interface ProfileInfo {
  name: string
  path: string
  content: string
  system_message: string
}

interface ProfileManagerProps {
  currentProfile: string
  onProfileChange: (profile: string) => void
}

export function ProfileManager({ currentProfile, onProfileChange }: ProfileManagerProps) {
  const [profiles, setProfiles] = useState<ProfileInfo[]>([])
  const [selectedProfile, setSelectedProfile] = useState<ProfileInfo | null>(null)
  const [isEditing, setIsEditing] = useState(false)
  const [editedMessage, setEditedMessage] = useState("")
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    loadProfiles()
  }, [])

  useEffect(() => {
    if (profiles.length > 0 && !selectedProfile) {
      const current = profiles.find(p => p.name === currentProfile) || profiles[0]
      setSelectedProfile(current)
      setEditedMessage(current.system_message)
    }
  }, [profiles, currentProfile, selectedProfile])

  const loadProfiles = async () => {
    try {
      setIsLoading(true)
      const availableProfiles = await invoke<ProfileInfo[]>("get_available_profiles")
      setProfiles(availableProfiles)
    } catch (error) {
      toast({
        title: "Error",
        description: `Failed to load profiles: ${error}`,
        variant: "destructive"
      })
    } finally {
      setIsLoading(false)
    }
  }

  const handleProfileSelect = (profileName: string) => {
    const profile = profiles.find(p => p.name === profileName)
    if (profile) {
      setSelectedProfile(profile)
      setEditedMessage(profile.system_message)
      onProfileChange(profileName)
    }
  }

  const handleEdit = () => {
    setIsEditing(true)
  }

  const handleSave = async () => {
    if (!selectedProfile) return

    try {
      await invoke("update_profile_system_message", {
        profileName: selectedProfile.name,
        newSystemMessage: editedMessage
      })

      // Update local state
      setSelectedProfile(prev => prev ? { ...prev, system_message: editedMessage } : null)
      setProfiles(prev => prev.map(p =>
        p.name === selectedProfile.name
          ? { ...p, system_message: editedMessage }
          : p
      ))

      setIsEditing(false)

      toast({
        title: "Success",
        description: `Profile ${selectedProfile.name} updated successfully`
      })
    } catch (error) {
      toast({
        title: "Error",
        description: `Failed to update profile: ${error}`,
        variant: "destructive"
      })
    }
  }

  const handleCancel = () => {
    if (selectedProfile) {
      setEditedMessage(selectedProfile.system_message)
    }
    setIsEditing(false)
  }

  if (isLoading) {
    return (
      <Card className="h-full">
        <CardContent className="flex items-center justify-center h-full">
          <div className="text-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
            <p className="text-muted-foreground">Loading profiles...</p>
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <div className="h-full flex flex-col space-y-6">
      {/* Profile Selection */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Brain className="w-5 h-5" />
            System Interpreter Profiles
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="profile-select">Select Profile</Label>
            <Select
              value={selectedProfile?.name || ""}
              onValueChange={handleProfileSelect}
            >
              <SelectTrigger>
                <SelectValue placeholder="Choose a profile" />
              </SelectTrigger>
              <SelectContent>
                {profiles.map((profile) => (
                  <SelectItem key={profile.name} value={profile.name}>
                    <div className="flex items-center gap-2">
                      <FileText className="w-4 h-4" />
                      {profile.name}
                      {profile.name === currentProfile && (
                        <Badge variant="secondary" className="text-xs">Active</Badge>
                      )}
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {selectedProfile && (
            <div className="flex items-center gap-2">
              <Badge variant="outline">
                <Settings className="w-3 h-3 mr-1" />
                {selectedProfile.name}
              </Badge>
              <Badge variant="secondary">
                {selectedProfile.system_message.length} chars
              </Badge>
            </div>
          )}
        </CardContent>
      </Card>

      {/* System Message Editor */}
      {selectedProfile && (
        <Card className="flex-1 flex flex-col">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2">
                <Edit3 className="w-5 h-5" />
                System Message Editor
              </CardTitle>
              <div className="flex items-center gap-2">
                {!isEditing ? (
                  <Button
                    onClick={handleEdit}
                    variant="outline"
                    size="sm"
                    className="flex items-center gap-2"
                  >
                    <Edit3 className="w-4 h-4" />
                    Edit
                  </Button>
                ) : (
                  <>
                    <Button
                      onClick={handleSave}
                      size="sm"
                      className="flex items-center gap-2"
                    >
                      <Save className="w-4 h-4" />
                      Save
                    </Button>
                    <Button
                      onClick={handleCancel}
                      variant="outline"
                      size="sm"
                      className="flex items-center gap-2"
                    >
                      <X className="w-4 h-4" />
                      Cancel
                    </Button>
                  </>
                )}
              </div>
            </div>
          </CardHeader>
          <CardContent className="flex-1 flex flex-col min-h-0">
            <ScrollArea className="flex-1">
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="system-message">System Message</Label>
                  <Textarea
                    id="system-message"
                    value={editedMessage}
                    onChange={(e) => setEditedMessage(e.target.value)}
                    disabled={!isEditing}
                    className="min-h-[400px] font-mono text-sm"
                    placeholder="Enter the system message for this profile..."
                  />
                </div>

                {isEditing && (
                  <div className="flex items-center gap-2 p-3 bg-amber-50 dark:bg-amber-950/20 rounded-lg border border-amber-200 dark:border-amber-800">
                    <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                    <p className="text-sm text-amber-800 dark:text-amber-200">
                      Changes will be saved to the profile file. Make sure to restart the server for changes to take effect.
                    </p>
                  </div>
                )}
              </div>
            </ScrollArea>
          </CardContent>
        </Card>
      )}

      {/* Profile Info */}
      {selectedProfile && (
        <Card>
          <CardHeader>
            <CardTitle>Profile Information</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <Label className="text-muted-foreground">Name</Label>
                <p className="font-medium">{selectedProfile.name}</p>
              </div>
              <div>
                <Label className="text-muted-foreground">File Path</Label>
                <p className="font-mono text-xs break-all">{selectedProfile.path}</p>
              </div>
            </div>
            <Separator />
            <div>
              <Label className="text-muted-foreground">System Message Preview</Label>
              <ScrollArea className="h-24 mt-2">
                <p className="text-sm text-muted-foreground whitespace-pre-wrap">
                  {selectedProfile.system_message.substring(0, 300)}
                  {selectedProfile.system_message.length > 300 && "..."}
                </p>
              </ScrollArea>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}