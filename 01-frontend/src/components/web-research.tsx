import { useState, useEffect } from "react"
import { invoke } from "@tauri-apps/api/core"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Badge } from "@/components/ui/badge"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Separator } from "@/components/ui/separator"
import { toast } from "@/components/ui/use-toast"
import { 
  Search, 
  Globe, 
  ExternalLink, 
  Clock, 
  TrendingUp, 
  FileText,
  Brain,
  Loader2,
  CheckCircle,
  AlertCircle
} from "lucide-react"

interface SearchResult {
  title: string
  link: string
  snippet: string
  position: number
  date?: string
  source?: string
}

interface NewsResult {
  title: string
  link: string
  snippet: string
  date: string
  source: string
  imageUrl?: string
}

interface ResearchSession {
  id: string
  query: string
  timestamp: number
  results: SearchResult[]
  news: NewsResult[]
  summary?: string
  status: "searching" | "completed" | "error"
}

export function WebResearch() {
  const [query, setQuery] = useState("")
  const [isSearching, setIsSearching] = useState(false)
  const [currentSession, setCurrentSession] = useState<ResearchSession | null>(null)
  const [researchHistory, setResearchHistory] = useState<ResearchSession[]>([])
  const [serperApiStatus, setSerperApiStatus] = useState<"checking" | "available" | "missing">("checking")
  const [autoSummary, setAutoSummary] = useState(true)

  useEffect(() => {
    checkSerperApiKey()
    loadResearchHistory()
  }, [])

  const checkSerperApiKey = async () => {
    try {
      const keys = await invoke<any[]>("get_api_keys")
      const serperKey = keys.find(key => key.name === "SERPER_API_KEY")
      setSerperApiStatus(serperKey?.key ? "available" : "missing")
    } catch (error) {
      console.error("Failed to check Serper API key:", error)
      setSerperApiStatus("missing")
    }
  }

  const loadResearchHistory = async () => {
    try {
      // Load previous research sessions from local storage or backend
      const saved = localStorage.getItem("research_history")
      if (saved) {
        setResearchHistory(JSON.parse(saved))
      }
    } catch (error) {
      console.error("Failed to load research history:", error)
    }
  }

  const saveResearchHistory = (sessions: ResearchSession[]) => {
    try {
      localStorage.setItem("research_history", JSON.stringify(sessions))
      setResearchHistory(sessions)
    } catch (error) {
      console.error("Failed to save research history:", error)
    }
  }

  const performWebSearch = async (searchQuery: string) => {
    if (!searchQuery.trim()) {
      toast({
        title: "Empty Query",
        description: "Please enter a search query",
        variant: "destructive"
      })
      return
    }

    if (serperApiStatus !== "available") {
      toast({
        title: "Serper API Key Missing",
        description: "Please add your Serper API key in the API Keys tab",
        variant: "destructive"
      })
      return
    }

    setIsSearching(true)
    
    const session: ResearchSession = {
      id: Date.now().toString(),
      query: searchQuery,
      timestamp: Date.now(),
      results: [],
      news: [],
      status: "searching"
    }
    
    setCurrentSession(session)

    try {
      // Perform web search using Serper API
      const searchResults = await invoke<any>("perform_web_search", {
        query: searchQuery,
        includeNews: true,
        maxResults: 10
      })

      session.results = searchResults.organic || []
      session.news = searchResults.news || []
      session.status = "completed"

      // Auto-generate summary if enabled
      if (autoSummary && session.results.length > 0) {
        await generateResearchSummary(session)
      }

      // Save to history
      const updatedHistory = [session, ...researchHistory].slice(0, 50) // Keep last 50 searches
      saveResearchHistory(updatedHistory)
      setCurrentSession(session)

      toast({
        title: "Research Complete",
        description: `Found ${session.results.length} results and ${session.news.length} news articles`,
      })

    } catch (error: any) {
      session.status = "error"
      setCurrentSession(session)
      toast({
        title: "Search Failed",
        description: error.message || "Failed to perform web search",
        variant: "destructive"
      })
    } finally {
      setIsSearching(false)
    }
  }

  const generateResearchSummary = async (session: ResearchSession) => {
    try {
      const summaryPrompt = `Based on the following search results for "${session.query}", provide a comprehensive summary:

Search Results:
${session.results.map(r => `Title: ${r.title}\\nSnippet: ${r.snippet}\\n`).join('\\n')}

News Articles:
${session.news.map(n => `Title: ${n.title}\\nSnippet: ${n.snippet}\\n`).join('\\n')}

Please provide a well-structured summary covering key points, trends, and insights.`

      const summary = await invoke<string>("generate_research_summary", {
        prompt: summaryPrompt,
        query: session.query
      })

      session.summary = summary
      setCurrentSession({ ...session })

    } catch (error) {
      console.error("Failed to generate summary:", error)
    }
  }

  const openLink = (url: string) => {
    invoke("open_external_link", { url })
  }

  const exportResearch = async (session: ResearchSession) => {
    try {
      const exportData = {
        query: session.query,
        timestamp: new Date(session.timestamp).toISOString(),
        results: session.results,
        news: session.news,
        summary: session.summary
      }

      await invoke("export_research_data", {
        data: exportData,
        filename: `research_${session.query.replace(/[^a-zA-Z0-9]/g, '_')}_${Date.now()}.json`
      })

      toast({
        title: "Research Exported",
        description: "Research data saved to file",
      })
    } catch (error) {
      toast({
        title: "Export Failed",
        description: "Could not export research data",
        variant: "destructive"
      })
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Globe className="w-5 h-5" />
            Web Research Tool
            {serperApiStatus === "available" ? (
              <Badge variant="default">
                <CheckCircle className="w-3 h-3 mr-1" />
                Ready
              </Badge>
            ) : (
              <Badge variant="destructive">
                <AlertCircle className="w-3 h-3 mr-1" />
                API Key Missing
              </Badge>
            )}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex gap-2">
            <div className="flex-1">
              <Input
                placeholder="Enter your research query..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && !isSearching && performWebSearch(query)}
                disabled={isSearching}
              />
            </div>
            <Button 
              onClick={() => performWebSearch(query)}
              disabled={isSearching || serperApiStatus !== "available"}
            >
              {isSearching ? (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              ) : (
                <Search className="w-4 h-4 mr-2" />
              )}
              Search
            </Button>
          </div>

          {serperApiStatus === "missing" && (
            <div className="p-4 bg-yellow-50 dark:bg-yellow-900/20 rounded-lg">
              <p className="text-sm text-yellow-800 dark:text-yellow-200">
                <AlertCircle className="w-4 h-4 inline mr-2" />
                Serper API key is required for web research. Please add your key in the API Keys tab.
              </p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Current Research Session */}
      {currentSession && (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2">
                <Brain className="w-5 h-5" />
                Research Results: "{currentSession.query}"
              </CardTitle>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => exportResearch(currentSession)}
                >
                  <FileText className="w-4 h-4 mr-2" />
                  Export
                </Button>
                <Badge variant={
                  currentSession.status === "completed" ? "default" : 
                  currentSession.status === "error" ? "destructive" : "secondary"
                }>
                  {currentSession.status}
                </Badge>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Web Results */}
              <div className="space-y-4">
                <h3 className="font-semibold flex items-center gap-2">
                  <Search className="w-4 h-4" />
                  Web Results ({currentSession.results.length})
                </h3>
                <ScrollArea className="h-[400px]">
                  <div className="space-y-3 pr-4">
                    {currentSession.results.map((result, index) => (
                      <Card key={index} className="p-4">
                        <div className="space-y-2">
                          <div className="flex items-start justify-between">
                            <h4 className="font-medium text-sm leading-tight">
                              {result.title}
                            </h4>
                            <Badge variant="outline" className="text-xs">
                              #{result.position}
                            </Badge>
                          </div>
                          <p className="text-sm text-muted-foreground">
                            {result.snippet}
                          </p>
                          <div className="flex items-center justify-between">
                            <span className="text-xs text-muted-foreground">
                              {result.source || new URL(result.link).hostname}
                            </span>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => openLink(result.link)}
                            >
                              <ExternalLink className="w-3 h-3" />
                            </Button>
                          </div>
                        </div>
                      </Card>
                    ))}
                  </div>
                </ScrollArea>
              </div>

              {/* News Results */}
              <div className="space-y-4">
                <h3 className="font-semibold flex items-center gap-2">
                  <TrendingUp className="w-4 h-4" />
                  News ({currentSession.news.length})
                </h3>
                <ScrollArea className="h-[400px]">
                  <div className="space-y-3 pr-4">
                    {currentSession.news.map((article, index) => (
                      <Card key={index} className="p-4">
                        <div className="space-y-2">
                          <h4 className="font-medium text-sm leading-tight">
                            {article.title}
                          </h4>
                          <p className="text-sm text-muted-foreground">
                            {article.snippet}
                          </p>
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-medium">
                                {article.source}
                              </span>
                              <Clock className="w-3 h-3" />
                              <span className="text-xs text-muted-foreground">
                                {article.date}
                              </span>
                            </div>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => openLink(article.link)}
                            >
                              <ExternalLink className="w-3 h-3" />
                            </Button>
                          </div>
                        </div>
                      </Card>
                    ))}
                  </div>
                </ScrollArea>
              </div>
            </div>

            {/* AI Summary */}
            {currentSession.summary && (
              <div className="mt-6 space-y-4">
                <Separator />
                <h3 className="font-semibold flex items-center gap-2">
                  <Brain className="w-4 h-4" />
                  AI Summary
                </h3>
                <Card className="p-4 bg-blue-50 dark:bg-blue-900/20">
                  <div className="whitespace-pre-wrap text-sm">
                    {currentSession.summary}
                  </div>
                </Card>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Research History */}
      {researchHistory.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Clock className="w-5 h-5" />
              Recent Research
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ScrollArea className="h-[200px]">
              <div className="space-y-2 pr-4">
                {researchHistory.slice(0, 10).map((session) => (
                  <div
                    key={session.id}
                    className="flex items-center justify-between p-2 rounded-lg hover:bg-muted cursor-pointer"
                    onClick={() => setCurrentSession(session)}
                  >
                    <div className="flex-1">
                      <p className="font-medium text-sm">{session.query}</p>
                      <p className="text-xs text-muted-foreground">
                        {new Date(session.timestamp).toLocaleString()} • 
                        {session.results.length} results
                      </p>
                    </div>
                    <Badge variant={
                      session.status === "completed" ? "default" : 
                      session.status === "error" ? "destructive" : "secondary"
                    } className="text-xs">
                      {session.status}
                    </Badge>
                  </div>
                ))}
              </div>
            </ScrollArea>
          </CardContent>
        </Card>
      )}
    </div>
  )
}