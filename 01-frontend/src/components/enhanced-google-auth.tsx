import { useState, useEffect } from "react"
import { isTauri } from "@tauri-apps/api/core" // Import isTauri

// Utility function to safely call Tauri APIs
const safeInvoke = async (command: string, args?: any) => {
  if (isTauri()) { // Use isTauri() for explicit check
    try {
      const { invoke } = await import("@tauri-apps/api/core");
      console.log(`Invoking command: ${command}`, args);
      const result = await invoke(command, args);
      console.log(`Command ${command} successful with result:`, result);
      return result;
    } catch (error) {
      console.error(`Error invoking command ${command}:`, error);
      toast({
        title: "Tauri Command Error",
        description: `Failed to execute '${command}'. Check console for details.`,
        variant: "destructive",
      });
      return null;
    }
  } else {
    console.warn(`Tauri not available, simulating command: ${command}`, args);
    // Simulate a successful response for non-Tauri environments if needed
    return Promise.resolve(null);
  }
};
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Separator } from "@/components/ui/separator"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { toast } from "@/components/ui/use-toast"
import {
  LogIn,
  LogOut,
  User,
  Shield,
  CheckCircle,
  AlertCircle,
  ExternalLink,
  Crown,
  Key,
  Settings,
  Info
} from "lucide-react"

interface UserAccount {
  id: string
  email: string
  name: string
  avatar_url?: string
  created_at: string
  subscription_tier: "free" | "pro" | "enterprise"
}

interface EnhancedGoogleAuthProps {
  onAuthSuccess?: (user: UserAccount) => void
  onSignOut?: () => void
}

export function EnhancedGoogleAuth({ onAuthSuccess, onSignOut }: EnhancedGoogleAuthProps) {
  const [user, setUser] = useState<UserAccount | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [isAuthenticating, setIsAuthenticating] = useState(false)
  const [showConfig, setShowConfig] = useState(false)
  const [authError, setAuthError] = useState<string | null>(null)
  const [showTryAgain, setShowTryAgain] = useState(false)
  const [clientId, setClientId] = useState("627091213229-51ochqafn4ehm1ocdcgqa14givl2009j.apps.googleusercontent.com")
  const [clientSecret, setClientSecret] = useState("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")
  const [redirectUri, setRedirectUri] = useState("http://localhost") // Updated based on user provided config
  const [authCode, setAuthCode] = useState("")

  useEffect(() => {
    checkAuthStatus()
    initializeGoogleOAuth()
  }, [])

  const initializeGoogleOAuth = async () => {
    if (!isTauri()) {
      console.log("Google OAuth initialization skipped (non-Tauri mode).");
      return;
    }
    const result = await safeInvoke("init_google_oauth", {
      clientId,
      clientSecret,
      redirectUri,
    })
    if (!result) console.log("Google OAuth initialization failed or skipped.");
  }

  const saveOAuthConfig = async () => {
    if (!clientId || !clientSecret) {
      toast({
        title: "Configuration Error",
        description: "Please provide both Client ID and Client Secret",
        variant: "destructive"
      })
      return
    }

    try {
      if (!isTauri()) {
        toast({
          title: "Configuration Skipped",
          description: "Running in browser mode - configuration not saved",
        });
        setShowConfig(false);
        return;
      }

      const result = await safeInvoke("init_google_oauth", {
        clientId,
        clientSecret,
        redirectUri
      })

      if (result !== null) {
        toast({
          title: "Configuration Saved",
          description: "Google OAuth configuration has been updated"
        })
        setShowConfig(false)
      } else {
        toast({
          title: "Configuration Failed",
          description: "Tauri command returned null. Check console for details.",
          variant: "destructive"
        })
      }
    } catch (error: any) {
      toast({
        title: "Configuration Failed",
        description: error.message || "Failed to save OAuth configuration",
        variant: "destructive"
      })
    }
  }

  const checkAuthStatus = async () => {
    setIsLoading(true)
    try {
      const userAccount = await safeInvoke("get_user_account") as UserAccount | null
      if (userAccount) {
        setUser(userAccount)
      } else {
        if (!isTauri()) {
          console.log("User not authenticated (non-Tauri mode).");
        } else {
          console.log("User not authenticated.");
        }
      }
    } catch (error) {
      // User not authenticated, which is fine
      console.log("User not authenticated")
    } finally {
      setIsLoading(false)
    }
  }

  const signInWithGoogle = async () => {
    if (!isTauri()) {
      toast({
        title: "Authentication Skipped",
        description: "Google OAuth is only available in Tauri desktop application.",
        variant: "destructive"
      });
      return;
    }

    setIsAuthenticating(true)
    setAuthError(null)
    setShowTryAgain(false)

    try {
      const authUrl = await safeInvoke("google_oauth_login") as string | null
      if (authUrl) {
        toast({
          title: "Authentication Started",
          description: "Complete the authentication in your browser.",
        })
      }

    } catch (error: any) {
      console.warn("Google OAuth failed:", error)
      setAuthError(error.message || "Failed to start Google authentication")
      setShowTryAgain(true)
      setIsAuthenticating(false)

      // Show error toast
      toast({
        title: "Authentication Error",
        description: error.message || "Failed to start Google authentication",
        variant: "destructive"
      })
    }
  }

  const tryAgain = () => {
    setAuthError(null)
    setShowTryAgain(false)
    signInWithGoogle()
  }

  const completeSignIn = async () => {
    if (!authCode.trim()) {
      toast({ title: "Missing Code", description: "Paste the authorization code.", variant: "destructive" })
      return
    }
    try {
      const account = await safeInvoke("google_oauth_callback", { code: authCode.trim() }) as UserAccount | null
      if (account) {
        setUser(account)
        setIsAuthenticating(false)
        setAuthError(null)
        setShowTryAgain(false)
        if (onAuthSuccess) onAuthSuccess(account)
        setAuthCode("")
        // Sign into Firebase as well (if configured)
        try {
          const tokens = await safeInvoke("get_google_oauth_tokens") as { access_token?: string; id_token?: string } | null
          if (tokens && (tokens.id_token || tokens.access_token)) {
            const { GoogleAuthProvider, signInWithCredential } = await import('firebase/auth')
            const { auth } = await import('@/lib/firebase')
            const cred = GoogleAuthProvider.credential(tokens.id_token, tokens.access_token)
            await signInWithCredential(auth, cred)
            toast({ title: "Firebase Connected", description: `Signed in to Firebase as ${account.email}` })
          }
        } catch (e: any) {
          console.warn('Firebase sign-in skipped:', e?.message || e)
        }
        toast({ title: "Welcome!", description: `Signed in as ${account.name}` })
      } else {
        throw new Error("Callback failed. Ensure redirect URI allows code copy.")
      }
    } catch (error: any) {
      toast({ title: "Sign In Failed", description: error.message || String(error), variant: "destructive" })
      setIsAuthenticating(false)
      setAuthError(error.message || "Failed to complete authentication")
      setShowTryAgain(true)
    }
  }

  const signOut = async () => {
    try {
      if (!isTauri()) {
        setUser(null);
        if (onSignOut) {
          onSignOut();
        }
        toast({
          title: "Signed Out",
          description: "You have been successfully signed out (non-Tauri mode)",
        });
        return;
      }

      const result = await safeInvoke("google_oauth_logout")

      if (result !== null) {
        setUser(null)

        // Call the callback if provided
        if (onSignOut) {
          onSignOut()
        }

        toast({
          title: "Signed Out",
          description: "You have been successfully signed out",
        })
      } else {
        toast({
          title: "Sign Out Failed",
          description: "Tauri command returned null. Check console for details.",
          variant: "destructive"
        })
      }
    } catch (error: any) {
      toast({
        title: "Sign Out Failed",
        description: error.message || "Failed to sign out",
        variant: "destructive"
      })
    }
  }

  const getTierColor = (tier: string) => {
    switch (tier) {
      case 'pro': return 'from-alice-secondary to-alice-accent'
      case 'enterprise': return 'from-alice-accent to-alice-primary'
      default: return 'from-alice-metal to-alice-dark-metal'
    }
  }

  const getTierIcon = (tier: string) => {
    switch (tier) {
      case 'pro': return <Shield className="w-4 h-4" />
      case 'enterprise': return <Crown className="w-4 h-4" />
      default: return <User className="w-4 h-4" />
    }
  }

  if (isLoading) {
    return (
      <div className="alice-card p-8 text-center">
        <div className="alice-loading w-8 h-8 mx-auto mb-4"></div>
        <p className="text-alice-metal">Checking authentication status...</p>
      </div>
    )
  }

  if (!user) {
    return (
      <div className="space-y-6">
        {/* Sign In Card */}
        <Card className="alice-card">
          <CardHeader className="text-center">
            <CardTitle className="flex items-center justify-center gap-2 alice-brand text-2xl">
              <Shield className="w-6 h-6" />
              ALICE AI Authentication
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="text-center space-y-4">
              <div className="w-16 h-16 bg-gradient-to-br from-alice-primary to-alice-secondary rounded-full flex items-center justify-center mx-auto">
                <Key className="w-8 h-8 text-alice-dark-bg" />
              </div>
              <div>
                <h3 className="text-lg font-semibold">Secure Account Access</h3>
                <p className="text-alice-metal text-sm">
                  Sign in with Google to access premium features, manage your API credits, and sync your settings across devices.
                </p>
              </div>
            </div>

            <div className="space-y-4">
              <Button
                onClick={signInWithGoogle}
                disabled={isAuthenticating}
                className="w-full alice-glow-button"
                size="lg"
              >
                <LogIn className="w-5 h-5 mr-2" />
                {isAuthenticating ? "Authenticating..." : "Sign in with Google"}
              </Button>

              <div className="flex gap-2">
                <Input placeholder="Paste authorization code" value={authCode} onChange={(e) => setAuthCode(e.target.value)} />
                <Button onClick={completeSignIn} variant="outline" disabled={!authCode.trim()}>
                  <CheckCircle className="w-4 h-4 mr-2" />
                  Complete Sign In
                </Button>
              </div>

              {authError && (
                <div className="p-4 bg-destructive/10 border border-destructive/30 rounded-lg">
                  <div className="flex items-center gap-2 text-destructive text-sm mb-2">
                    <AlertCircle className="w-4 h-4" />
                    <span className="font-medium">Authentication Error</span>
                  </div>
                  <p className="text-sm text-destructive/80 mb-3">{authError}</p>
                  {showTryAgain && (
                    <Button
                      onClick={tryAgain}
                      variant="outline"
                      size="sm"
                      className="w-full"
                    >
                      <AlertCircle className="w-4 h-4 mr-2" />
                      Try Again
                    </Button>
                  )}
                </div>
              )}
            </div>

            <Separator />

            <div className="space-y-3">
              <h4 className="font-medium text-sm">Benefits of signing in:</h4>
              <div className="space-y-2 text-sm">
                <div className="flex items-center gap-2">
                  <CheckCircle className="w-4 h-4 text-alice-primary" />
                  <span>Purchase and manage API credits</span>
                </div>
                <div className="flex items-center gap-2">
                  <CheckCircle className="w-4 h-4 text-alice-primary" />
                  <span>Track usage and spending</span>
                </div>
                <div className="flex items-center gap-2">
                  <CheckCircle className="w-4 h-4 text-alice-primary" />
                  <span>Sync settings across devices</span>
                </div>
                <div className="flex items-center gap-2">
                  <CheckCircle className="w-4 h-4 text-alice-primary" />
                  <span>Access premium features</span>
                </div>
                <div className="flex items-center gap-2">
                  <CheckCircle className="w-4 h-4 text-alice-primary" />
                  <span>Priority customer support</span>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Privacy & Security */}
        <Card className="alice-card">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Shield className="w-5 h-5 text-alice-secondary" />
              Privacy & Security
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="flex items-start gap-2">
              <CheckCircle className="w-4 h-4 text-alice-primary mt-0.5 flex-shrink-0" />
              <span>We only access your email and basic profile information</span>
            </div>
            <div className="flex items-start gap-2">
              <CheckCircle className="w-4 h-4 text-alice-primary mt-0.5 flex-shrink-0" />
              <span>Your API keys are encrypted and stored securely</span>
            </div>
            <div className="flex items-start gap-2">
              <CheckCircle className="w-4 h-4 text-alice-primary mt-0.5 flex-shrink-0" />
              <span>We never share your data with third parties</span>
            </div>
            <div className="flex items-start gap-2">
              <CheckCircle className="w-4 h-4 text-alice-primary mt-0.5 flex-shrink-0" />
              <span>You can delete your account at any time</span>
            </div>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* User Profile Card */}
      <Card className="alice-card">
        <CardContent className="p-6">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-4">
              <Avatar className="w-16 h-16 ring-2 ring-alice-primary/30">
                <AvatarImage src={user.avatar_url} alt={user.name} />
                <AvatarFallback className="bg-gradient-to-br from-alice-primary to-alice-secondary text-alice-dark-bg font-bold text-lg">
                  {user.name.charAt(0).toUpperCase()}
                </AvatarFallback>
              </Avatar>
              <div className="space-y-1">
                <h3 className="text-xl font-bold alice-brand">{user.name}</h3>
                <p className="text-alice-metal">{user.email}</p>
                <div className="flex items-center gap-2">
                  <Badge className={`bg-gradient-to-r ${getTierColor(user.subscription_tier)} text-white`}>
                    {getTierIcon(user.subscription_tier)}
                    {user.subscription_tier.toUpperCase()} PLAN
                  </Badge>
                  <Badge variant="outline" className="text-xs">
                    <CheckCircle className="w-3 h-3 mr-1" />
                    Verified
                  </Badge>
                </div>
              </div>
            </div>
            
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
        </CardContent>
      </Card>

      {/* Account Actions */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card className="alice-card">
          <CardContent className="p-4">
            <div className="flex items-center gap-3 mb-3">
              <div className="w-10 h-10 bg-alice-primary/20 rounded-lg flex items-center justify-center">
                <Key className="w-5 h-5 text-alice-primary" />
              </div>
              <div>
                <h4 className="font-semibold">API Credits</h4>
                <p className="text-sm text-alice-metal">Manage your credits</p>
              </div>
            </div>
            <Button variant="outline" className="w-full" size="sm">
              <ExternalLink className="w-4 h-4 mr-2" />
              View Account
            </Button>
          </CardContent>
        </Card>

        <Card className="alice-card">
          <CardContent className="p-4">
            <div className="flex items-center gap-3 mb-3">
              <div className="w-10 h-10 bg-alice-secondary/20 rounded-lg flex items-center justify-center">
                <Crown className="w-5 h-5 text-alice-secondary" />
              </div>
              <div>
                <h4 className="font-semibold">Subscription</h4>
                <p className="text-sm text-alice-metal">Upgrade your plan</p>
              </div>
            </div>
            <Button className="w-full alice-glow-button" size="sm">
              Upgrade Plan
            </Button>
          </CardContent>
        </Card>
      </div>

      {/* Account Stats */}
        {/* Removed static account overview mock data */}
    </div>
  )
}
