import { useState, useEffect } from "react"
import { invoke } from "@tauri-apps/api/core"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"
import { Separator } from "@/components/ui/separator"
import { ScrollArea } from "@/components/ui/scroll-area"
import { toast } from "@/components/ui/use-toast"
import { 
  User, 
  CreditCard, 
  DollarSign, 
  Key,
  Shield,
  Crown,
  Zap,
  RefreshCw,
  AlertCircle
} from "lucide-react"

interface UserAccount {
  id: string
  email: string
  name: string
  avatar_url?: string
  created_at: string
  subscription_tier: "free" | "pro" | "enterprise"
}

interface CreditBalance {
  total_credits: number
  used_credits: number
  remaining_credits: number
  last_updated: string
  expires_at?: string
}

interface Subscription {
  id: string
  status: "active" | "cancelled" | "past_due" | "trialing"
  current_period_start: string
  current_period_end: string
  tier: "free" | "pro" | "enterprise"
  price: number
  currency: string
  auto_renew: boolean
}

interface Transaction {
  id: string
  type: "credit_purchase" | "subscription" | "usage"
  amount: number
  credits?: number
  currency: string
  status: "completed" | "pending" | "failed"
  created_at: string
  description: string
}

interface APIKeyUsage {
  key_name: string
  usage_today: number
  usage_month: number
  cost_today: number
  cost_month: number
  last_used: string
}

export function AccountPage() {
  const [user, setUser] = useState<UserAccount | null>(null)
  const [credits, setCredits] = useState<CreditBalance | null>(null)
  const [subscription, setSubscription] = useState<Subscription | null>(null)
  const [transactions, setTransactions] = useState<Transaction[]>([])
  const [apiUsage, setApiUsage] = useState<APIKeyUsage[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isRefreshing, setIsRefreshing] = useState(false)

  useEffect(() => {
    loadAccountData()
  }, [])

  const loadAccountData = async () => {
    setIsLoading(true)
    try {
      // Load user account info
      const userInfo = await invoke<UserAccount>("get_user_account")
      setUser(userInfo)

      // Load credit balance
      const creditInfo = await invoke<CreditBalance>("get_credit_balance")
      setCredits(creditInfo)

      // Load subscription info
      const subInfo = await invoke<Subscription>("get_subscription_info")
      setSubscription(subInfo)

      // Load transaction history
      const txHistory = await invoke<Transaction[]>("get_transaction_history", { limit: 10 })
      setTransactions(txHistory)

      // Load API usage stats
      const usage = await invoke<APIKeyUsage[]>("get_api_usage_stats")
      setApiUsage(usage)

    } catch (error: unknown) {
      console.error("Failed to load account data:", error)
      toast({
        title: "Error Loading Account",
        description: (error as Error).message || "Failed to load account information",
        variant: "destructive"
      })
    } finally {
      setIsLoading(false)
    }
  }

  const refreshAccount = async () => {
    setIsRefreshing(true)
    await loadAccountData()
    setIsRefreshing(false)
    toast({
      title: "Account Refreshed",
      description: "Account data has been updated",
    })
  }

  const purchaseCredits = async (amount: number) => {
    try {
      const paymentUrl = await invoke<string>("create_stripe_payment_session", {
        amount,
        type: "credits",
        credits: amount * 10, // $1 = 10 credits
      })
      
      // Open Stripe checkout
      window.open(paymentUrl, '_blank')
      
    } catch (error: unknown) {
      toast({
        title: "Payment Failed",
        description: (error as Error).message || "Failed to create payment session",
        variant: "destructive"
      })
    }
  }

  const upgradeSubscription = async (tier: "pro" | "enterprise") => {
    try {
      const paymentUrl = await invoke<string>("create_stripe_payment_session", {
        type: "subscription",
        tier,
        amount: tier === "pro" ? 2999 : 9999, // $29.99 or $99.99
      })
      
      window.open(paymentUrl, '_blank')
      
    } catch (error: unknown) {
      toast({
        title: "Upgrade Failed",
        description: (error as Error).message || "Failed to create subscription",
        variant: "destructive"
      })
    }
  }

  const cancelSubscription = async () => {
    try {
      await invoke("cancel_subscription")
      await loadAccountData()
      toast({
        title: "Subscription Cancelled",
        description: "Your subscription will end at the current period",
      })
    } catch (error: unknown) {
      toast({
        title: "Cancellation Failed",
        description: (error as Error).message || "Failed to cancel subscription",
        variant: "destructive"
      })
    }
  }

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    })
  }

  const formatCurrency = (amount: number, currency = 'USD') => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency
    }).format(amount / 100)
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
      case 'pro': return <Zap className="w-4 h-4" />
      case 'enterprise': return <Crown className="w-4 h-4" />
      default: return <User className="w-4 h-4" />
    }
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="alice-loading w-8 h-8"></div>
      </div>
    )
  }

  if (!user) {
    return (
      <div className="alice-card p-8 text-center space-y-4">
        <AlertCircle className="w-12 h-12 text-alice-primary mx-auto" />
        <h3 className="text-xl font-semibold">Account Not Found</h3>
        <p className="text-muted-foreground">Please sign in to view your account information.</p>
      </div>
    )
  }

  const creditUsagePercentage = credits ? (credits.used_credits / credits.total_credits) * 100 : 0

  return (
    <div className="space-y-6">
      {/* Header with User Info */}
      <div className="alice-card p-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-full bg-gradient-to-br from-alice-primary to-alice-secondary flex items-center justify-center text-alice-dark-bg font-bold text-xl">
              {user.name?.charAt(0)?.toUpperCase() || user.email.charAt(0).toUpperCase()}
            </div>
            <div>
              <h2 className="text-2xl font-bold alice-brand">{user.name || "Alice AI User"}</h2>
              <p className="text-alice-metal">{user.email}</p>
              <div className="flex items-center gap-2 mt-2">
                <Badge className={`bg-gradient-to-r ${getTierColor(subscription?.tier || 'free')} text-white`}>
                  {getTierIcon(subscription?.tier || 'free')}
                  {subscription?.tier?.toUpperCase() || 'FREE'} PLAN
                </Badge>
                <Badge variant="outline" className="text-xs">
                  Member since {formatDate(user.created_at)}
                </Badge>
              </div>
            </div>
          </div>
          <Button onClick={refreshAccount} disabled={isRefreshing} className="alice-glow-button">
            <RefreshCw className={`w-4 h-4 mr-2 ${isRefreshing ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Credit Balance */}
        <div className="lg:col-span-2 space-y-6">
          <Card className="alice-card">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <DollarSign className="w-5 h-5 text-alice-primary" />
                API Credits
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {credits ? (
                <>
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-3xl font-bold alice-brand">
                        {credits.remaining_credits.toLocaleString()}
                      </div>
                      <div className="text-sm text-alice-metal">
                        of {credits.total_credits.toLocaleString()} credits remaining
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-sm text-alice-metal">Used this month</div>
                      <div className="text-xl font-semibold">
                        {credits.used_credits.toLocaleString()}
                      </div>
                    </div>
                  </div>
                  
                  <div className="space-y-2">
                    <div className="flex justify-between text-sm">
                      <span>Usage</span>
                      <span>{creditUsagePercentage.toFixed(1)}%</span>
                    </div>
                    <Progress value={creditUsagePercentage} className="h-2" />
                  </div>
                  
                  <div className="flex gap-2">
                    <Button onClick={() => purchaseCredits(10)} variant="outline" size="sm">
                      $10 (100 credits)
                    </Button>
                    <Button onClick={() => purchaseCredits(25)} variant="outline" size="sm">
                      $25 (250 credits)
                    </Button>
                    <Button onClick={() => purchaseCredits(50)} className="alice-glow-button" size="sm">
                      $50 (500 credits)
                    </Button>
                  </div>
                </>
              ) : (
                <div className="text-center py-8">
                  <AlertCircle className="w-12 h-12 text-alice-primary mx-auto mb-4" />
                  <p className="text-alice-metal">No credit information available</p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* API Usage Stats */}
          <Card className="alice-card">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Key className="w-5 h-5 text-alice-secondary" />
                API Usage
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ScrollArea className="h-[300px] pr-4">
                <div className="space-y-3">
                  {apiUsage.length > 0 ? apiUsage.map((usage, index) => (
                    <div key={index} className="alice-card p-4 border-l-4 border-alice-circuit-blue">
                      <div className="flex justify-between items-start mb-2">
                        <h4 className="font-semibold">{usage.key_name}</h4>
                        <Badge variant="outline" className="text-xs">
                          {formatCurrency(usage.cost_month)}
                        </Badge>
                      </div>
                      <div className="grid grid-cols-2 gap-4 text-sm">
                        <div>
                          <div className="text-alice-metal">Today</div>
                          <div>{usage.usage_today.toLocaleString()} calls</div>
                          <div className="text-alice-primary">{formatCurrency(usage.cost_today)}</div>
                        </div>
                        <div>
                          <div className="text-alice-metal">This Month</div>
                          <div>{usage.usage_month.toLocaleString()} calls</div>
                          <div className="text-alice-secondary">{formatCurrency(usage.cost_month)}</div>
                        </div>
                      </div>
                      <div className="text-xs text-alice-metal mt-2">
                        Last used: {formatDate(usage.last_used)}
                      </div>
                    </div>
                  )) : (
                    <div className="text-center py-8">
                      <Key className="w-12 h-12 text-alice-metal mx-auto mb-4" />
                      <p className="text-alice-metal">No API usage data available</p>
                    </div>
                  )}
                </div>
              </ScrollArea>
            </CardContent>
          </Card>
        </div>

        {/* Subscription & Billing */}
        <div className="space-y-6">
          {/* Subscription Info */}
          <Card className="alice-card">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Shield className="w-5 h-5 text-alice-accent" />
                Subscription
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {subscription ? (
                <>
                  <div className={`p-4 rounded-lg bg-gradient-to-r ${getTierColor(subscription.tier)} text-white`}>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        {getTierIcon(subscription.tier)}
                        <span className="font-bold">{subscription.tier.toUpperCase()}</span>
                      </div>
                      <Badge 
                        variant={subscription.status === 'active' ? 'default' : 'destructive'}
                        className="bg-white/20 text-white border-white/30"
                      >
                        {subscription.status}
                      </Badge>
                    </div>
                    <div className="mt-2">
                      <div className="text-lg font-bold">
                        {formatCurrency(subscription.price, subscription.currency)}
                        <span className="text-sm font-normal">/month</span>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="flex justify-between text-sm">
                      <span>Current Period</span>
                      <span>{formatDate(subscription.current_period_start)}</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span>Renews On</span>
                      <span>{formatDate(subscription.current_period_end)}</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span>Auto Renew</span>
                      <span>{subscription.auto_renew ? 'Yes' : 'No'}</span>
                    </div>
                  </div>

                  <Separator />

                  <div className="space-y-2">
                    {subscription.tier === 'free' ? (
                      <>
                        <Button onClick={() => upgradeSubscription('pro')} className="w-full alice-glow-button">
                          Upgrade to Pro - $29.99/mo
                        </Button>
                        <Button onClick={() => upgradeSubscription('enterprise')} variant="outline" className="w-full">
                          Enterprise - $99.99/mo
                        </Button>
                      </>
                    ) : (
                      <>
                        {subscription.tier === 'pro' && (
                          <Button onClick={() => upgradeSubscription('enterprise')} className="w-full alice-glow-button">
                            Upgrade to Enterprise
                          </Button>
                        )}
                        <Button onClick={cancelSubscription} variant="destructive" className="w-full">
                          Cancel Subscription
                        </Button>
                      </>
                    )}
                  </div>
                </>
              ) : (
                <div className="text-center space-y-4">
                  <Crown className="w-12 h-12 text-alice-primary mx-auto" />
                  <div>
                    <h3 className="font-semibold">Free Plan</h3>
                    <p className="text-sm text-alice-metal">Upgrade for more features</p>
                  </div>
                  <Button onClick={() => upgradeSubscription('pro')} className="w-full alice-glow-button">
                    Upgrade to Pro
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Recent Transactions */}
          <Card className="alice-card">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <CreditCard className="w-5 h-5 text-alice-secondary" />
                Recent Transactions
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ScrollArea className="h-[200px] pr-4">
                <div className="space-y-2">
                  {transactions.length > 0 ? transactions.map((tx) => (
                    <div key={tx.id} className="flex justify-between items-center p-3 alice-card">
                      <div>
                        <div className="font-medium text-sm">{tx.description}</div>
                        <div className="text-xs text-alice-metal">
                          {formatDate(tx.created_at)}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="font-semibold">
                          {formatCurrency(tx.amount, tx.currency)}
                        </div>
                        <Badge 
                          variant={tx.status === 'completed' ? 'default' : tx.status === 'pending' ? 'secondary' : 'destructive'}
                          className="text-xs"
                        >
                          {tx.status}
                        </Badge>
                      </div>
                    </div>
                  )) : (
                    <div className="text-center py-8">
                      <CreditCard className="w-12 h-12 text-alice-metal mx-auto mb-4" />
                      <p className="text-alice-metal">No transactions yet</p>
                    </div>
                  )}
                </div>
              </ScrollArea>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}