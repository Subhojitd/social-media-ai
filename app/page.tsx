"use client";

import { useState, useRef, useEffect } from "react";
import { Loader2, Search, Copy, Check, Sparkles, Globe, MessageSquare, Briefcase, Camera, ArrowRight, ChevronDown, ChevronUp, Link2 } from "lucide-react";

const TONES = [
  "Professional & Insightful",
  "Casual & Edgy",
  "Humorous & Witty",
  "Data-driven & Analytical",
  "Persuasive & Bold",
];

const SUGGESTIONS = [
  "The future of solid-state batteries in EVs",
  "Impact of AI on software engineering jobs",
  "Top 5 sustainable tech trends for 2026",
  "Why minimal viable products (MVPs) fail",
];

function parseTag(text: string, tag: string) {
  const match = new RegExp(`<${tag}>([\\s\\S]*?)(?:<\\/${tag}>|$)`, "i").exec(text);
  return match ? match[1].trim() : "";
}

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <button
      onClick={handleCopy}
      className="p-2 bg-zinc-800/50 hover:bg-zinc-700/50 border border-zinc-700/50 rounded-md transition-all text-zinc-300 hover:text-zinc-100"
      title="Copy to clipboard"
    >
      {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
    </button>
  );
}

export default function Home() {
  const [topic, setTopic] = useState("");
  const [tone, setTone] = useState(TONES[0]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");
  const [fullText, setFullText] = useState("");
  const [sources, setSources] = useState<{url: string, content: string, title?: string}[]>([]);
  const [showSources, setShowSources] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const linkedinRaw = parseTag(fullText, "linkedin");
  const twitterRaw = parseTag(fullText, "twitter");
  const instagramRaw = parseTag(fullText, "instagram");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!topic) return;

    setIsGenerating(true);
    setFullText("");
    setStatusMessage("Initializing agent...");
    setSources([]);
    setShowSources(false);

    try {
      const response = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ topic, tone }),
      });

      if (!response.ok) {
        throw new Error("Failed to generate");
      }

      if (!response.body) return;

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let done = false;
      let accumulatedText = "";

      while (!done) {
        const { value, done: readerDone } = await reader.read();
        done = readerDone;
        if (value) {
          const chunk = decoder.decode(value, { stream: true });
          const events = chunk.split("\n\n").filter(Boolean);
          
          for (const ev of events) {
            if (ev.startsWith("data: ")) {
              try {
                const data = JSON.stringify(ev.slice(6)); // oops wait I need JSON.parse
                const parsed = JSON.parse(ev.slice(6));
                
                if (parsed.type === "tool") {
                  setStatusMessage(parsed.message);
                } else if (parsed.type === "chunk") {
                  setStatusMessage("Generating posts...");
                  accumulatedText += parsed.content;
                  setFullText(accumulatedText);
                } else if (parsed.type === "sources") {
                  setSources(parsed.sources);
                } else if (parsed.type === "done") {
                  setStatusMessage("Complete!");
                } else if (parsed.type === "error") {
                  setStatusMessage("Error: " + parsed.message);
                }
              } catch (e) {
                console.error("Error parsing stream event", e, ev);
              }
            }
          }
        }
      }
    } catch (e) {
      console.error(e);
      setStatusMessage("An error occurred");
    } finally {
      setIsGenerating(false);
    }
  };

  // Close suggestions when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (inputRef.current && !inputRef.current.contains(event.target as Node)) {
        setShowSuggestions(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleSuggestionClick = (suggestion: string) => {
    setTopic(suggestion);
    setShowSuggestions(false);
    if (inputRef.current) inputRef.current.focus();
  };

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-50 font-sans selection:bg-zinc-800 selection:text-zinc-100 overflow-hidden relative">
      {/* Background Effects */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-zinc-900 via-zinc-950 to-zinc-950 -z-10" />
      <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] rounded-full bg-blue-900/20 blur-[120px] pointer-events-none -z-10" />
      <div className="absolute bottom-[-10%] right-[-10%] w-[30%] h-[30%] rounded-full bg-purple-900/10 blur-[100px] pointer-events-none -z-10" />

      <main className="container mx-auto px-4 py-16 max-w-6xl relative z-10 flex flex-col items-center">
        {/* Header */}
        <div className="text-center mb-12 space-y-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-zinc-900/50 border border-zinc-800/80 text-sm font-medium text-zinc-300 shadow-sm backdrop-blur-sm mb-4">
            <Sparkles className="w-4 h-4 text-blue-400" />
            <span>Autonomous AI Social Agent</span>
          </div>
          <h1 className="text-5xl md:text-6xl font-bold tracking-tight text-white mb-4">
            Create content on <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-indigo-400">autopilot</span>
          </h1>
          <p className="text-zinc-400 max-w-2xl mx-auto text-lg">
            Enter any topic. Our agent autonomously researches the web and crafts high-converting, tailored posts for LinkedIn, Twitter, and Instagram.
          </p>
        </div>

        {/* Input Form & Controls */}
        <div className="w-full max-w-3xl shadow-2xl relative mb-12">
          <div className="absolute -inset-[1px] rounded-xl bg-gradient-to-r from-blue-500/30 to-indigo-500/30 blur-[2px] opacity-20" />
          <div className="relative bg-zinc-900/90 backdrop-blur-xl border border-zinc-800 rounded-xl p-3 sm:p-4 transition-all shadow-[0_0_40px_rgba(0,0,0,0.5)]">
            <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
              <div className="relative flex-1 flex flex-col" ref={inputRef}>
                <div className="relative flex items-center bg-zinc-950/50 rounded-lg p-2 border border-zinc-800 focus-within:border-zinc-600 transition-colors">
                  <Search className="w-5 h-5 text-zinc-400 ml-2 shrink-0" />
                  <input
                    type="text"
                    value={topic}
                    onChange={(e) => setTopic(e.target.value)}
                    onFocus={() => setShowSuggestions(true)}
                    placeholder="E.g., The future of solid-state batteries in EVs..."
                    className="flex-1 bg-transparent border-none text-zinc-100 placeholder:text-zinc-500 focus:outline-none p-3 text-base sm:text-lg"
                    disabled={isGenerating}
                  />
                </div>
                
                {/* Suggestions Dropdown */}
                {showSuggestions && !topic && (
                  <div className="absolute top-full left-0 right-0 mt-2 bg-zinc-900 border border-zinc-800 rounded-lg shadow-xl overflow-hidden z-50">
                    <ul className="py-2">
                       <li className="px-4 py-2 text-xs font-semibold text-zinc-500 uppercase tracking-wider bg-zinc-900/50">Suggested Topics</li>
                      {SUGGESTIONS.map((sug) => (
                        <li key={sug}>
                          <button
                            type="button"
                            onClick={() => handleSuggestionClick(sug)}
                            className="w-full text-left px-4 py-3 text-sm text-zinc-300 hover:bg-zinc-800 focus:bg-zinc-800 transition-colors"
                          >
                            {sug}
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
              <div className="flex gap-2">
                <select 
                  value={tone}
                  onChange={(e) => setTone(e.target.value)}
                  className="bg-zinc-950/50 border border-zinc-800 text-zinc-300 rounded-lg px-4 py-3 sm:py-3 focus:outline-none focus:border-zinc-600 appearance-none min-w-[150px] sm:min-w-[180px] shadow-inner text-sm h-[56px] sm:h-auto font-medium"
                  disabled={isGenerating}
                  style={{ backgroundImage: `url('data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="%23A1A1AA" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg>')`, backgroundRepeat: 'no-repeat', backgroundPosition: 'right 1rem center' }}
                >
                  {TONES.map(t => <option key={t} value={t}>{t}</option>)}
                </select>
                <button
                  type="submit"
                  disabled={isGenerating || !topic.trim()}
                  className="bg-zinc-100 hover:bg-white text-zinc-950 px-6 sm:px-8 py-3 rounded-lg font-bold transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 whitespace-nowrap h-[56px] sm:h-auto"
                >
                  {isGenerating ? <Loader2 className="w-5 h-5 animate-spin" /> : <>Generate <ArrowRight className="w-4 h-4" /></>}
                </button>
              </div>
            </form>
          </div>
        </div>

        {/* Processing State & Citations */}
        <div className="flex flex-col items-center mb-12 w-full max-w-2xl px-4">
          {(isGenerating || statusMessage) && (
            <div className="flex items-center gap-3 text-sm text-zinc-400 animate-fade-in bg-zinc-900/40 px-4 py-2 rounded-full border border-zinc-800/50 backdrop-blur-sm z-10 relative shadow-sm">
              {isGenerating ? (
                <Loader2 className="w-4 h-4 animate-spin text-blue-400" />
              ) : (
                <Globe className="w-4 h-4 text-emerald-400" />
              )}
              <span className="font-medium tracking-wide">{statusMessage}</span>
            </div>
          )}
          
          {sources.length > 0 && (
            <div className="w-full mt-4 animate-fade-in flex flex-col items-center">
              <button 
                onClick={() => setShowSources(!showSources)}
                className="flex items-center gap-2 text-xs font-medium text-zinc-400 hover:text-zinc-200 bg-zinc-900/60 px-4 py-2 rounded-full border border-zinc-800/80 transition-colors shadow-sm"
              >
                <Link2 className="w-3.5 h-3.5" />
                {sources.length} Sources Retrieved
                {showSources ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              </button>
              
              {showSources && (
                 <div className="w-full mt-4 grid gap-3 animate-fade-in">
                   {sources.map((src, i) => (
                      <a key={i} href={src.url} target="_blank" rel="noopener noreferrer" className="block p-4 rounded-xl bg-zinc-900/50 border border-zinc-800 hover:bg-zinc-800/80 hover:border-zinc-700 transition-all text-left group shadow-lg">
                         <div className="text-sm font-semibold text-blue-400 mb-1 group-hover:text-blue-300 transition-colors flex items-center gap-2">
                           {src.title || new URL(src.url).hostname}
                         </div>
                         <div className="text-xs text-zinc-400 line-clamp-2 leading-relaxed">
                           {src.content}
                         </div>
                      </a>
                   ))}
                 </div>
              )}
            </div>
          )}
        </div>

        {/* Output Grid */}
        <div className="w-full grid grid-cols-1 lg:grid-cols-3 gap-6 animate-fade-in">
          <PlatformCard
            platform="LinkedIn"
            icon={<Briefcase className="w-5 h-5 text-[#0A66C2]" />}
            content={linkedinRaw}
            isLoading={isGenerating && !linkedinRaw}
          />
          <PlatformCard
            platform="X / Twitter"
            icon={<MessageSquare className="w-5 h-5 text-zinc-100" />}
            content={twitterRaw}
            isLoading={isGenerating && !twitterRaw}
          />
          <PlatformCard
            platform="Instagram"
            icon={<Camera className="w-5 h-5 text-[#E1306C]" />}
            content={instagramRaw}
            isLoading={isGenerating && !instagramRaw}
          />
        </div>
      </main>
    </div>
  );
}

function PlatformCard({
  platform,
  icon,
  content,
  isLoading,
}: {
  platform: string;
  icon: React.ReactNode;
  content: string;
  isLoading: boolean;
}) {
  return (
    <div className="flex flex-col h-[500px] bg-zinc-900/60 backdrop-blur-xl border border-zinc-800 rounded-2xl overflow-hidden shadow-xl transition-all hover:border-zinc-700/80 group">
      <div className="flex items-center justify-between p-4 border-b border-zinc-800/80 bg-zinc-900/40">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-zinc-800/80 rounded-lg shadow-inner group-hover:bg-zinc-800 transition-colors">
            {icon}
          </div>
          <h3 className="font-semibold text-zinc-200 tracking-wide">{platform}</h3>
        </div>
        {content && <CopyButton text={content} />}
      </div>
      <div className="p-6 flex-1 overflow-y-auto custom-scrollbar">
        {isLoading ? (
          <div className="flex flex-col space-y-4 animate-pulse">
            <div className="h-4 bg-zinc-800 rounded w-3/4"></div>
            <div className="h-4 bg-zinc-800 rounded w-1/2"></div>
            <div className="h-4 bg-zinc-800 rounded w-5/6"></div>
          </div>
        ) : content ? (
          <div className="text-zinc-300 text-sm md:text-base leading-relaxed whitespace-pre-wrap font-medium">
            {content}
          </div>
        ) : (
          <div className="flex w-full h-full items-center justify-center text-zinc-600 text-sm">
            Pending generation...
          </div>
        )}
      </div>
    </div>
  );
}
