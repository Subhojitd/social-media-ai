"use client";

import { useState, useRef, useEffect } from "react";
import { Loader2, Search, Copy, Check, Sparkles, Globe, MessageSquare, Briefcase, Camera, ArrowRight } from "lucide-react";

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
  const [isGenerating, setIsGenerating] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");
  const [fullText, setFullText] = useState("");

  const linkedinRaw = parseTag(fullText, "linkedin");
  const twitterRaw = parseTag(fullText, "twitter");
  const instagramRaw = parseTag(fullText, "instagram");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!topic) return;

    setIsGenerating(true);
    setFullText("");
    setStatusMessage("Initializing agent...");

    try {
      const response = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ topic }),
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

        {/* Input Form */}
        <div className="w-full max-w-2xl shadow-2xl relative mb-12">
          <div className="absolute -inset-[1px] rounded-xl bg-gradient-to-r from-blue-500/30 to-indigo-500/30 blur-[2px] opacity-20" />
          <form onSubmit={handleSubmit} className="relative flex items-center bg-zinc-900/80 backdrop-blur-xl border border-zinc-800 rounded-xl p-2 gap-2 transition-all focus-within:border-zinc-600 focus-within:bg-zinc-900/90 shadow-[0_0_40px_rgba(0,0,0,0.5)]">
            <Search className="w-5 h-5 text-zinc-400 ml-3 shrink-0" />
            <input
              type="text"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="E.g., The future of solid-state batteries in EVs..."
              className="flex-1 bg-transparent border-none text-zinc-100 placeholder:text-zinc-500 focus:outline-none p-3 text-lg"
              disabled={isGenerating}
            />
            <button
              type="submit"
              disabled={isGenerating || !topic.trim()}
              className="bg-white text-zinc-950 hover:bg-zinc-200 px-6 py-3 rounded-lg font-semibold transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
            >
              {isGenerating ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  Agent Active
                </>
              ) : (
                <>
                  Generate <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>
        </div>

        {/* Processing State */}
        {(isGenerating || statusMessage) && (
          <div className="flex items-center gap-3 text-sm text-zinc-400 mb-12 animate-fade-in bg-zinc-900/40 px-4 py-2 rounded-full border border-zinc-800/50 backdrop-blur-sm">
            {isGenerating ? (
              <Loader2 className="w-4 h-4 animate-spin text-blue-400" />
            ) : (
              <Globe className="w-4 h-4 text-emerald-400" />
            )}
            <span className="font-medium tracking-wide">{statusMessage}</span>
          </div>
        )}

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
