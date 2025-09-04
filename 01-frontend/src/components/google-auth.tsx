import { useState, useEffect } from "react"
import { invoke } from "@tauri-apps/api/core"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar"
import { Input } from "@/components/ui/input"
import { toast } from "@/components/ui/use-toast"
import { LogIn, LogOut, User, Shield, CheckCircle } from "lucide-react"

interface GoogleUser {
  id: string
  email: string
  name: string
  picture: string
  verified_email: boolean
}

interface GoogleAuthProps {
  onAuthChange?: (user: GoogleUser | null) => void
}

export function GoogleAuth({ onAuthChange }: GoogleAuthProps) {
  const [user, setUser] = useState<GoogleUser | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [isInitialized, setIsInitialized] = useState(false)
  const [clientId, setClientId] = useState("")
  const [clientSecret, setClientSecret] = useState("")
  const [redirectUri, setRedirectUri] = useState("http://localhost")
  const [authCode, setAuthCode] = useState("")

  useEffect(() => {
    initializeAuth()
  }, [])

  const initializeAuth = async () => {
    try {
      // Initialize OAuth; backend can read env if placeholders provided
      await invoke("init_google_oauth", {
        clientId: clientId || "your-google-client-id.apps.googleusercontent.com",
        clientSecret: clientSecret || "your-google-client-secret",
        redirectUri: redirectUri || "urn:ietf:wg:oauth:2.0:oob"
      })
      
      setIsInitialized(true)
      
      // Check if user is already logged in
      const savedUser = localStorage.getItem('google_user')
      if (savedUser) {
        const parsedUser = JSON.parse(savedUser)
        setUser(parsedUser)
        onAuthChange?.(parsedUser)
      }
    } catch (error) {
      console.error("Failed to initialize OAuth:", error)
      toast({
        title: "Authentication Error",
        description: "Failed to initialize Google authentication",
        variant: "destructive"
      })
    }
  }

  const signInWithGoogle = async () => {
    if (!isInitialized) {
      toast({
        title: "Error",
        description: "Authentication not initialized",
        variant: "destructive"
      })
      return
    }

    setIsLoading(true)
    try {
      // Start login and open browser from backend
      const authUrl = await invoke<string>("google_oauth_login")
      if (!authUrl) throw new Error("Failed to start Google OAuth")

      toast({
        title: "Sign In",
        description: "Complete authentication in your browser.",
      })

      // Poll for the authorization code
      pollForAuthCode()
    } catch (error) {
      toast({
        title: "Sign In Error",
        description: `Failed to sign in with Google: ${error}`,
        variant: "destructive"
      })
    } finally {
      setIsLoading(false)
    }
  }

  const pollForAuthCode = () => {
    const pollInterval = setInterval(async () => {
      try {
        const code = await invoke<string | null>("get_oauth_code")
        if (code) {
          setAuthCode(code)
          await completeSignIn()
          clearInterval(pollInterval)
        }
      } catch (error) {
        // Continue polling if no code yet
      }
    }, 1000)

    // Stop polling after 5 minutes
    setTimeout(() => {
      clearInterval(pollInterval)
      toast({
        title: "Timeout",
        description: "Authentication timed out. Please try again.",
        variant: "destructive"
      })
    }, 300000)
  }

  const completeSignIn = async () => {
    try {
      const account = await invoke<GoogleUser>("google_oauth_callback", { code: authCode.trim() })
      setUser(account)
      localStorage.setItem('google_user', JSON.stringify(account))
      onAuthChange?.(account)
      setAuthCode("")
      // Fetch Google tokens from backend and sign into Firebase
      try {
        const tokens = await invoke<{ access_token?: string; id_token?: string }>("get_google_oauth_tokens")
        if (tokens && (tokens.id_token || tokens.access_token)) {
          const { GoogleAuthProvider, signInWithCredential } = await import('firebase/auth')
          const { auth } = await import('@/lib/firebase')
          const cred = GoogleAuthProvider.credential(tokens.id_token, tokens.access_token)
          await signInWithCredential(auth, cred)
          toast({ title: "Firebase Connected", description: `Signed in to Firebase as ${account.email}` })
        }
      } catch (e) {
        // Non-fatal if Firebase not configured
        console.warn('Firebase sign-in skipped:', e)
      }
      toast({ title: "Sign In Complete", description: `Welcome, ${account.name}` })
    } catch (error) {
      if (!authCode.trim()) {
        // No code available yet, continue polling
        return
      }
      toast({ title: "Completion Failed", description: String(error), variant: "destructive" })
    }
  }

  const signOut = async () => {
    setUser(null)
    localStorage.removeItem('google_user')
    onAuthChange?.(null)
    
    toast({
      title: "Signed Out",
      description: "You have been signed out successfully",
    })
  }

  if (!isInitialized) {
    return (
      <Card className="w-full">
        <CardContent className="p-6">
          <div className="flex items-center justify-center space-x-2">
            <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
            <span className="text-sm text-muted-foreground">Initializing authentication...</span>
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Shield className="w-5 h-5" />
          Google Authentication
        </CardTitle>
      </CardHeader>
      <CardContent>
        {user ? (
          <div className="space-y-4">
            <div className="flex items-center gap-4">
              <Avatar className="w-12 h-12">
                <AvatarImage src={user.picture} alt={user.name} />
                <AvatarFallback>
                  <User className="w-6 h-6" />
                </AvatarFallback>
              </Avatar>
              <div className="flex-1">
                <h3 className="font-semibold">{user.name}</h3>
                <p className="text-sm text-muted-foreground flex items-center gap-1">
                  {user.email}
                  {user.verified_email && (
                    <CheckCircle className="w-3 h-3 text-green-500" />
                  )}
                </p>
              </div>
              <Badge variant="default">Authenticated</Badge>
            </div>
            
            <div className="flex gap-2">
              <Button
                onClick={signOut}
                variant="outline"
                size="sm"
                className="flex items-center gap-2"
              >
                <LogOut className="w-4 h-4" />
                Sign Out
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="text-center space-y-2">
              <User className="w-12 h-12 mx-auto text-muted-foreground" />
              <h3 className="font-semibold">Not signed in</h3>
              <p className="text-sm text-muted-foreground">
                Sign in with your Google account to access personalized features
              </p>
            </div>
            
            <div className="space-y-2">
              <Button
                onClick={signInWithGoogle}
                disabled={isLoading}
                className="w-full flex items-center gap-2"
              >
                {isLoading ? (
                  <>
                    <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
                    Opening browser...
                  </>
                ) : (
                  <>
                    <LogIn className="w-4 h-4" />
                    Sign in with Google
                  </>
                )}
              </Button>
              {redirectUri === "urn:ietf:wg:oauth:2.0:oob" && (
                <div className="flex gap-2">
                  <Input
                    placeholder="Paste authorization code"
                    value={authCode}
                    onChange={(e) => setAuthCode(e.target.value)}
                  />
                  <Button onClick={completeSignIn} variant="outline" className="flex items-center gap-2">
                    <CheckCircle className="w-4 h-4" />
                    Complete Sign In
                  </Button>
                </div>
              )}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
