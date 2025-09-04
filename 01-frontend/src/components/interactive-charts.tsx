import React, { useMemo, useState, useCallback } from 'react'
import {
  LineChart,
  Line,
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
  RadialBarChart,
  RadialBar,
  ComposedChart,
  Scatter,
  ScatterChart
} from 'recharts'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Activity,
  Cpu,
  HardDrive,
  Network,
  Clock,
  TrendingUp,
  TrendingDown,
  Download,
  RefreshCw,
  Zap
} from 'lucide-react'
import { motion } from 'framer-motion'
import { cn } from '@/lib/utils'

// Sample data interfaces
interface SystemMetric {
  timestamp: number
  cpu: number
  memory: number
  disk: number
  network: number
}

interface ServerMetric {
  timestamp: number
  requests: number
  latency: number
  errors: number
  users: number
}

interface AIMetric {
  timestamp: number
  tokens: number
  responses: number
  accuracy: number
  cost: number
}

// Color palette for consistent theming
const chartColors = {
  primary: 'hsl(217, 91%, 60%)',
  secondary: 'hsl(162, 63%, 41%)',
  accent: 'hsl(280, 100%, 70%)',
  success: 'hsl(142, 69%, 58%)',
  warning: 'hsl(45, 93%, 58%)',
  error: 'hsl(0, 84%, 60%)',
  muted: 'hsl(210, 11%, 65%)',
  gradient: ['#4F46E5', '#06B6D4', '#10B981', '#F59E0B', '#EF4444']
}

// Chart data generators (in a real app, this would come from APIs)
const generateSystemMetrics = (hours: number = 24): SystemMetric[] => {
  const data: SystemMetric[] = []
  const now = Date.now()
  const interval = (hours * 60 * 60 * 1000) / 100 // 100 data points

  for (let i = 0; i < 100; i++) {
    data.push({
      timestamp: now - (99 - i) * interval,
      cpu: Math.random() * 100,
      memory: Math.random() * 100,
      disk: Math.random() * 100,
      network: Math.random() * 100
    })
  }
  return data
}

const generateServerMetrics = (hours: number = 24): ServerMetric[] => {
  const data: ServerMetric[] = []
  const now = Date.now()
  const interval = (hours * 60 * 60 * 1000) / 50 // 50 data points

  for (let i = 0; i < 50; i++) {
    data.push({
      timestamp: now - (49 - i) * interval,
      requests: Math.floor(Math.random() * 1000),
      latency: Math.random() * 200,
      errors: Math.floor(Math.random() * 50),
      users: Math.floor(Math.random() * 500)
    })
  }
  return data
}

const generateAIMetrics = (hours: number = 24): AIMetric[] => {
  const data: AIMetric[] = []
  const now = Date.now()
  const interval = (hours * 60 * 60 * 1000) / 30 // 30 data points

  for (let i = 0; i < 30; i++) {
    data.push({
      timestamp: now - (29 - i) * interval,
      tokens: Math.floor(Math.random() * 10000),
      responses: Math.floor(Math.random() * 100),
      accuracy: 0.7 + Math.random() * 0.3,
      cost: Math.random() * 50
    })
  }
  return data
}

// Custom Tooltip Component
interface TooltipProps {
  active?: boolean;
  payload?: Array<{
    color: string;
    dataKey: string;
    value: number;
  }>;
  label?: number;
  formatter?: (value: number, dataKey: string) => string;
}

const CustomTooltip = ({ active, payload, label, formatter }: TooltipProps) => {
  if (!active || !payload || !payload.length) return null

  return (
    <div className="bg-background/95 backdrop-blur-sm border border-gray-300 rounded-lg p-3 shadow-lg">
      <p className="text-sm font-medium mb-2">
        {new Date(label ?? 0).toLocaleString()}
      </p>
      {payload.map((entry, index: number) => (
        <div key={index} className="flex items-center gap-2 text-sm">
          <div
            className="w-3 h-3 rounded-sm"
            style={{ backgroundColor: entry.color }}
          />
          <span className="capitalize">{entry.dataKey}:</span>
          <span className="font-medium">
            {formatter ? formatter(entry.value, entry.dataKey) : entry.value}
          </span>
        </div>
      ))}
    </div>
  )
}

// System Performance Chart
export const SystemPerformanceChart: React.FC<{
  timeRange?: '1h' | '6h' | '24h' | '7d'
  className?: string
}> = ({ timeRange = '24h', className }) => {
  const [viewType, setViewType] = useState<'line' | 'area'>('area')
  
  const data = useMemo(() => {
    const hours = timeRange === '1h' ? 1 : timeRange === '6h' ? 6 : timeRange === '24h' ? 24 : 168
    return generateSystemMetrics(hours)
  }, [timeRange])

  const Chart = viewType === 'area' ? AreaChart : LineChart

  return (
    <Card className={cn("w-full", className)}>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4">
        <div>
          <CardTitle className="flex items-center gap-2">
            <Activity className="w-5 h-5 text-primary" />
            System Performance
          </CardTitle>
          <p className="text-sm text-muted-foreground">
            Real-time system resource monitoring
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Select value={viewType} onValueChange={(value: 'line' | 'area') => setViewType(value)}>
            <SelectTrigger className="w-24">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="area">Area</SelectItem>
              <SelectItem value="line">Line</SelectItem>
            </SelectContent>
          </Select>
          <Button variant="outline" size="sm">
            <Download className="w-4 h-4" />
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        <div className="h-80 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <Chart data={data} margin={{ top: 5, right: 30, left: 20, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" className="opacity-30" />
              <XAxis 
                dataKey="timestamp"
                tickFormatter={(value) => new Date(value).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                className="text-xs"
              />
              <YAxis className="text-xs" />
              <Tooltip content={<CustomTooltip formatter={(value: number) => `${value.toFixed(1)}%`} />} />
              <Legend />
              
              {viewType === 'area' ? (
                <>
                  <Area
                    type="monotone"
                    dataKey="cpu"
                    stackId="1"
                    stroke={chartColors.primary}
                    fill={chartColors.primary}
                    fillOpacity={0.6}
                    name="CPU"
                  />
                  <Area
                    type="monotone"
                    dataKey="memory"
                    stackId="2"
                    stroke={chartColors.secondary}
                    fill={chartColors.secondary}
                    fillOpacity={0.6}
                    name="Memory"
                  />
                  <Area
                    type="monotone"
                    dataKey="disk"
                    stackId="3"
                    stroke={chartColors.warning}
                    fill={chartColors.warning}
                    fillOpacity={0.6}
                    name="Disk"
                  />
                  <Area
                    type="monotone"
                    dataKey="network"
                    stackId="4"
                    stroke={chartColors.success}
                    fill={chartColors.success}
                    fillOpacity={0.6}
                    name="Network"
                  />
                </>
              ) : (
                <>
                  <Line
                    type="monotone"
                    dataKey="cpu"
                    stroke={chartColors.primary}
                    strokeWidth={2}
                    name="CPU"
                  />
                  <Line
                    type="monotone"
                    dataKey="memory"
                    stroke={chartColors.secondary}
                    strokeWidth={2}
                    name="Memory"
                  />
                  <Line
                    type="monotone"
                    dataKey="disk"
                    stroke={chartColors.warning}
                    strokeWidth={2}
                    name="Disk"
                  />
                  <Line
                    type="monotone"
                    dataKey="network"
                    stroke={chartColors.success}
                    strokeWidth={2}
                    name="Network"
                  />
                </>
              )}
            </Chart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  )
}

// Server Analytics Chart
export const ServerAnalyticsChart: React.FC<{
  className?: string
}> = ({ className }) => {
  const data = generateServerMetrics()

  return (
    <Card className={cn("w-full", className)}>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Network className="w-5 h-5 text-secondary" />
          Server Analytics
        </CardTitle>
        <p className="text-sm text-muted-foreground">
          Request patterns and response times
        </p>
      </CardHeader>
      <CardContent>
        <div className="h-80 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={data} margin={{ top: 5, right: 30, left: 20, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" className="opacity-30" />
              <XAxis 
                dataKey="timestamp"
                tickFormatter={(value) => new Date(value).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                className="text-xs"
              />
              <YAxis yAxisId="left" className="text-xs" />
              <YAxis yAxisId="right" orientation="right" className="text-xs" />
              <Tooltip content={<CustomTooltip />} />
              <Legend />
              
              <Bar yAxisId="left" dataKey="requests" fill={chartColors.primary} name="Requests" />
              <Line yAxisId="right" type="monotone" dataKey="latency" stroke={chartColors.error} strokeWidth={2} name="Latency (ms)" />
              <Line yAxisId="left" type="monotone" dataKey="errors" stroke={chartColors.warning} strokeWidth={2} name="Errors" />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  )
}

// AI Usage Metrics
export const AIUsageChart: React.FC<{
  className?: string
}> = ({ className }) => {
  const data = generateAIMetrics()
  
  // Pie chart data for token distribution
  const tokenDistribution = [
    { name: 'Text Generation', value: 45, color: chartColors.primary },
    { name: 'Code Analysis', value: 30, color: chartColors.secondary },
    { name: 'Image Processing', value: 15, color: chartColors.warning },
    { name: 'Data Analysis', value: 10, color: chartColors.success }
  ]

  return (
    <Card className={cn("w-full", className)}>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Zap className="w-5 h-5 text-accent" />
          AI Usage Metrics
        </CardTitle>
        <p className="text-sm text-muted-foreground">
          Token usage and AI model performance
        </p>
      </CardHeader>
      <CardContent>
        <Tabs defaultValue="usage" className="w-full">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="usage">Usage Over Time</TabsTrigger>
            <TabsTrigger value="distribution">Token Distribution</TabsTrigger>
          </TabsList>
          
          <TabsContent value="usage" className="mt-4">
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={data} margin={{ top: 5, right: 30, left: 20, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" className="opacity-30" />
                  <XAxis 
                    dataKey="timestamp"
                    tickFormatter={(value) => new Date(value).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    className="text-xs"
                  />
                  <YAxis className="text-xs" />
                  <Tooltip content={<CustomTooltip />} />
                  <Legend />
                  <Line type="monotone" dataKey="tokens" stroke={chartColors.primary} strokeWidth={2} name="Tokens" />
                  <Line type="monotone" dataKey="responses" stroke={chartColors.secondary} strokeWidth={2} name="Responses" />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </TabsContent>
          
          <TabsContent value="distribution" className="mt-4">
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={tokenDistribution}
                    cx="50%"
                    cy="50%"
                    labelLine={false}
                    label={({ name, percent }) => `${name}: ${((percent ?? 0) * 100).toFixed(0)}%`}
                    outerRadius={80}
                    fill="#8884d8"
                    dataKey="value"
                  >
                    {tokenDistribution.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  )
}

// Metric Summary Cards
export const MetricSummaryCards: React.FC<{
  systemMetrics: SystemMetric[]
  serverMetrics: ServerMetric[]
  className?: string
}> = ({ systemMetrics, serverMetrics, className }) => {
  const latestSystem = systemMetrics[systemMetrics.length - 1]
  const latestServer = serverMetrics[serverMetrics.length - 1]

  const metrics = [
    {
      title: 'CPU Usage',
      value: `${latestSystem?.cpu.toFixed(1)}%`,
      icon: <Cpu className="w-4 h-4" />,
      trend: 'up',
      change: '+2.3%',
      color: 'text-blue-500'
    },
    {
      title: 'Memory Usage',
      value: `${latestSystem?.memory.toFixed(1)}%`,
      icon: <HardDrive className="w-4 h-4" />,
      trend: 'down',
      change: '-0.8%',
      color: 'text-green-500'
    },
    {
      title: 'Active Users',
      value: latestServer?.users.toString() || '0',
      icon: <Activity className="w-4 h-4" />,
      trend: 'up',
      change: '+15.2%',
      color: 'text-purple-500'
    },
    {
      title: 'Response Time',
      value: `${latestServer?.latency.toFixed(0)}ms` || '0ms',
      icon: <Clock className="w-4 h-4" />,
      trend: 'down',
      change: '-5.4%',
      color: 'text-orange-500'
    }
  ]

  return (
    <div className={cn("grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4", className)}>
      {metrics.map((metric, index) => (
        <motion.div
          key={metric.title}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: index * 0.1 }}
        >
          <Card className="hover:shadow-md transition-all duration-200">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">
                    {metric.title}
                  </p>
                  <div className="flex items-center gap-2 mt-2">
                    <p className="text-2xl font-bold">{metric.value}</p>
                    <div className={cn(
                      "flex items-center gap-1 text-xs",
                      metric.trend === 'up' ? 'text-green-500' : 'text-red-500'
                    )}>
                      {metric.trend === 'up' ? (
                        <TrendingUp className="w-3 h-3" />
                      ) : (
                        <TrendingDown className="w-3 h-3" />
                      )}
                      {metric.change}
                    </div>
                  </div>
                </div>
                <div className={cn("p-2 rounded-lg bg-muted", metric.color)}>
                  {metric.icon}
                </div>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      ))}
    </div>
  )
}

// Main Interactive Dashboard Component
export const InteractiveDashboard: React.FC<{
  className?: string
}> = ({ className }) => {
  const [timeRange, setTimeRange] = useState<'1h' | '6h' | '24h' | '7d'>('24h')
  const [isRefreshing, setIsRefreshing] = useState(false)

  const systemMetrics = useMemo(() => {
    const hours = timeRange === '1h' ? 1 : timeRange === '6h' ? 6 : timeRange === '24h' ? 24 : 168
    return generateSystemMetrics(hours)
  }, [timeRange])

  const serverMetrics = useMemo(() => {
    const hours = timeRange === '1h' ? 1 : timeRange === '6h' ? 6 : timeRange === '24h' ? 24 : 168
    return generateServerMetrics(hours)
  }, [timeRange])

  const handleRefresh = useCallback(async () => {
    setIsRefreshing(true)
    // Simulate API call
    await new Promise(resolve => setTimeout(resolve, 1000))
    setIsRefreshing(false)
  }, [])

  return (
    <div className={cn("space-y-6", className)}>
      {/* Controls */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Analytics Dashboard</h2>
          <p className="text-muted-foreground">
            Real-time monitoring and performance insights
          </p>
        </div>
        
        <div className="flex items-center gap-2">
          <Select value={timeRange} onValueChange={(value: '1h' | '6h' | '24h' | '7d') => setTimeRange(value)}>
            <SelectTrigger className="w-24">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="1h">1h</SelectItem>
              <SelectItem value="6h">6h</SelectItem>
              <SelectItem value="24h">24h</SelectItem>
              <SelectItem value="7d">7d</SelectItem>
            </SelectContent>
          </Select>
          
          <Button
            variant="outline"
            size="sm"
            onClick={handleRefresh}
            disabled={isRefreshing}
          >
            <RefreshCw className={cn("w-4 h-4", isRefreshing && "animate-spin")} />
          </Button>
        </div>
      </div>

      {/* Summary Cards */}
      <MetricSummaryCards 
        systemMetrics={systemMetrics}
        serverMetrics={serverMetrics}
      />

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <SystemPerformanceChart timeRange={timeRange} />
        <ServerAnalyticsChart />
      </div>
      
      {/* AI Metrics */}
      <AIUsageChart />
    </div>
  )
}

export default InteractiveDashboard