import { StateGraph, Annotation, START, END } from "@langchain/langgraph";
import { ChatGoogleGenerativeAI } from "@langchain/google-genai";
import { ToolNode } from "@langchain/langgraph/prebuilt";
import { BaseMessage } from "@langchain/core/messages";
import { tool } from "@langchain/core/tools";
import { z } from "zod";
import { tavily } from "@tavily/core";

// Define the state map
export const GraphState = Annotation.Root({
  messages: Annotation<BaseMessage[]>({
    reducer: (x, y) => x.concat(y),
    default: () => [],
  }),
});

// Setup Tool
let tavilyClient: ReturnType<typeof tavily>;
try { tavilyClient = tavily({ apiKey: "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" }); } catch (e) { /* ignore in browser build */ }

const searchTool = tool(
  async ({ query }) => {
    const results = await tavilyClient.search(query, { maxResults: 3 });
    return JSON.stringify(results.results);
  },
  {
    name: "tavily_search_results_json",
    description: "A search engine optimized for comprehensive, accurate, and trusted results. Useful for when you need to answer questions about current events. Input should be a search query.",
    schema: z.object({
      query: z.string().describe("The search query"),
    }),
  }
);
const tools = [searchTool];
const toolNode = new ToolNode(tools);

// Setup Model
const model = new ChatGoogleGenerativeAI({
  model: "gemini-2.5-flash",
  temperature: 0.7,
  apiKey: "AIzaSyDGv1vy5DqP0DPR9lP7D279d2HQ4oUW7Y0"
}).bindTools(tools);

// Define the function that calls the model
async function callModel(state: typeof GraphState.State) {
  const messages = state.messages;
  const response = await model.invoke(messages);
  return { messages: [response] };
}

// Define the function that determines whether to continue or not
function shouldContinue(state: typeof GraphState.State) {
  const messages = state.messages;
  const lastMessage = messages[messages.length - 1] as any;

  // If there is no logic for tool calls, stop
  if (!lastMessage.tool_calls?.length) {
    return END;
  }
  // Otherwise, continue to tool node
  return "tools";
}

const workflow = new StateGraph(GraphState)
  .addNode("agent", callModel)
  .addNode("tools", toolNode)
  .addEdge(START, "agent")
  .addConditionalEdges("agent", shouldContinue)
  .addEdge("tools", "agent");

export const appGraph = workflow.compile();
