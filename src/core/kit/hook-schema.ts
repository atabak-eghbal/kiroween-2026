import { z } from 'zod';

/** The current Kiro hook file format (`.kiro/hooks/<name>.json`), limited to what the kit writes. */
export const HookFileSchema = z.object({
  version: z.literal('v1'),
  hooks: z
    .array(
      z.object({
        name: z.string().min(1),
        description: z.string().min(1),
        trigger: z.enum(['PostFileSave', 'PostTaskExec']),
        matcher: z.string().optional(),
        action: z.discriminatedUnion('type', [
          z.object({ type: z.literal('command'), command: z.string().min(1) }),
          z.object({ type: z.literal('agent'), prompt: z.string().min(1) }),
        ]),
        timeout: z.number().int().nonnegative().optional(),
      }),
    )
    .min(1),
});
export type HookFile = z.infer<typeof HookFileSchema>;

/** The Kiro custom agent format (kiro.dev/docs/custom-agents/configuration-reference), limited to what the kit writes. */
export const AgentFileSchema = z.object({
  name: z.string().min(1),
  description: z.string().min(1),
  prompt: z.string().min(1),
  tools: z.array(z.string()),
  resources: z.array(z.string().startsWith('file://')),
  permissions: z.object({
    rules: z.array(
      z.object({
        capability: z.string(),
        match: z.array(z.string()).optional(),
        exclude: z.array(z.string()).optional(),
        effect: z.enum(['allow', 'ask', 'deny']),
      }),
    ),
  }),
});
export type AgentFile = z.infer<typeof AgentFileSchema>;
