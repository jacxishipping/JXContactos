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

export const maxDuration = 60;

const MODEL = process.env.AI_MODEL ?? "openai/gpt-4o-mini";

export async function POST(req: Request) {
  const body = await req.json();
  const messages = (body.messages ?? []) as UIMessage[];
  const domain: DomainId = isDomainId(body.domain)
    ? body.domain
    : DEFAULT_DOMAIN;

  const userContext = await formatUserContext(domain);
  const tools = createNexusTools(domain);

  const result = streamText({
    model: MODEL,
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
