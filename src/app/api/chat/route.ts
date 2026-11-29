import {
  convertToModelMessages,
  createUIMessageStreamResponse,
  isStepCount,
  streamText,
  toUIMessageStream,
  type UIMessage,
} from "ai";
import { buildInstructions } from "@/lib/prompt";
import { createNexusTools } from "@/lib/tools";
import { DEFAULT_DOMAIN, isDomainId, type DomainId } from "@/lib/domains";
import { formatUserContext } from "@/lib/db/memories";
import { getLanguageModel, hasAiProvider } from "@/lib/ai/provider";

export const maxDuration = 60;

export async function POST(req: Request) {
  if (!hasAiProvider()) {
    return Response.json(
      {
        error:
          "No AI provider configured. Set AI_GATEWAY_API_KEY, AI_BASE_URL + AI_API_KEY, or OPENAI_API_KEY — or open AI provider settings.",
      },
      { status: 503 },
    );
  }

  const body = await req.json();
  const messages = (body.messages ?? []) as UIMessage[];
  const domain: DomainId = isDomainId(body.domain)
    ? body.domain
    : DEFAULT_DOMAIN;

  const userContext = await formatUserContext(domain);
  const tools = createNexusTools(domain);

  const result = streamText({
    model: getLanguageModel(),
    instructions: buildInstructions(domain, userContext),
    messages: await convertToModelMessages(messages),
    tools,
    toolApproval: {
      proposeAction: "user-approval",
    },
    stopWhen: isStepCount(6),
  });

  return createUIMessageStreamResponse({
    stream: toUIMessageStream({ stream: result.stream }),
  });
}
