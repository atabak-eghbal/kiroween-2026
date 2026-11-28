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
