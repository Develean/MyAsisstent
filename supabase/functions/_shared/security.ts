// Shared Edge Function security utilities:
// - Explicit CORS origin allowlist (no wildcard '*')
// - Security response headers
// - Safe JSON parsing & runtime schema validation for request payloads and LLM outputs

const DEFAULT_ALLOWED_ORIGINS = [
  'http://localhost:8081',
  'http://localhost:19006',
  'http://localhost:3000',
  'http://127.0.0.1:8081',
  'http://127.0.0.1:19006',
];

const getAllowedOrigins = (): Set<string> => {
  const configured = (Deno.env.get('ALLOWED_ORIGINS') || '')
    .split(',')
    .map((o) => o.trim())
    .filter((o) => o.length > 0 && o !== '*');

  return new Set(configured.length > 0 ? configured : DEFAULT_ALLOWED_ORIGINS);
};

export const isOriginAllowed = (req: Request): boolean => {
  const origin = req.headers.get('Origin');
  // Native mobile clients (React Native / Expo) omit the Origin header
  if (!origin) return true;
  return getAllowedOrigins().has(origin);
};

export const buildCorsHeaders = (req: Request): Record<string, string> => {
  const origin = req.headers.get('Origin');
  const allowed = getAllowedOrigins();
  const headers: Record<string, string> = {
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'X-Content-Type-Options': 'nosniff',
    'Cache-Control': 'no-store',
    Vary: 'Origin',
  };

  if (origin && allowed.has(origin)) {
    headers['Access-Control-Allow-Origin'] = origin;
  }

  return headers;
};

export const makeJsonResponse = (req: Request, body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      ...buildCorsHeaders(req),
      'Content-Type': 'application/json',
    },
  });

export const handleCorsPreflight = (req: Request): Response | null => {
  if (req.method === 'OPTIONS') {
    if (!isOriginAllowed(req)) {
      return new Response('Forbidden origin', { status: 403, headers: buildCorsHeaders(req) });
    }
    return new Response('ok', { status: 200, headers: buildCorsHeaders(req) });
  }
  if (!isOriginAllowed(req)) {
    return makeJsonResponse(req, { error: 'Forbidden origin' }, 403);
  }
  return null;
};

export const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

export const safeParseJsonObject = (rawText: string): Record<string, unknown> | null => {
  try {
    const cleaned = String(rawText || '')
      .trim()
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/i, '');
    if (!cleaned) return null;
    const parsed = JSON.parse(cleaned);
    return isPlainObject(parsed) ? parsed : null;
  } catch {
    return null;
  }
};

export const parseRequestJson = async (req: Request): Promise<Record<string, unknown> | null> => {
  try {
    const parsed = await req.json();
    return isPlainObject(parsed) ? parsed : null;
  } catch {
    return null;
  }
};

export interface ValidatedScheduleProposal {
  proposalHash: string;
  reasoning: string;
  operations: Array<{
    action: 'MOVE_TASK' | 'ADJUST_SCHEDULE';
    entityType: 'tasks' | 'schedules';
    entityId: number;
    previousValues: Record<string, unknown>;
    newValues: Record<string, unknown>;
  }>;
}

export const validateScheduleProposal = (
  raw: Record<string, unknown> | null
): ValidatedScheduleProposal | null => {
  if (!raw) return null;
  const reasoning = typeof raw.reasoning === 'string' ? raw.reasoning.trim().slice(0, 800) : '';
  if (!Array.isArray(raw.operations)) return null;

  const validOps: ValidatedScheduleProposal['operations'] = [];
  for (const op of raw.operations.slice(0, 5)) {
    if (!isPlainObject(op)) continue;
    const action = op.action;
    const entityType = op.entityType;
    const entityId = Number(op.entityId);
    if (
      (action !== 'MOVE_TASK' && action !== 'ADJUST_SCHEDULE') ||
      (entityType !== 'tasks' && entityType !== 'schedules') ||
      !Number.isFinite(entityId) ||
      !isPlainObject(op.previousValues) ||
      !isPlainObject(op.newValues)
    ) {
      continue;
    }
    validOps.push({
      action,
      entityType,
      entityId,
      previousValues: op.previousValues,
      newValues: op.newValues,
    });
  }

  return {
    proposalHash:
      typeof raw.proposalHash === 'string' && raw.proposalHash.trim().length > 0
        ? raw.proposalHash.trim().slice(0, 128)
        : `cloud_${Date.now()}`,
    reasoning: reasoning || 'Jadwal dioptimalkan oleh Aiko AI.',
    operations: validOps,
  };
};

const ALLOWED_VOICE_TOOLS = new Set([
  'add_schedule',
  'update_schedule',
  'create_task',
  'update_task',
  'complete_task',
  'create_exam',
  'update_exam',
  'add_note',
  'start_focus',
  'pause_focus',
  'reset_focus',
  'delete_task',
  'delete_schedule',
  'delete_exam',
  'query_summary',
  'search_books',
  'navigate_to',
]);

const ALLOWED_RISK_LEVELS = new Set(['low', 'medium', 'high']);

export interface ValidatedVoiceOutput {
  transcript: string;
  replyText: string;
  needsConfirmation: boolean;
  toolCalls: Array<{
    tool: string;
    args: Record<string, unknown>;
    riskLevel: 'low' | 'medium' | 'high';
    label: string;
  }>;
}

export const validateVoiceAssistantOutput = (
  raw: Record<string, unknown> | null
): ValidatedVoiceOutput | null => {
  if (!raw) return null;
  const transcript = typeof raw.transcript === 'string' ? raw.transcript.slice(0, 500) : '';
  const replyText =
    typeof raw.replyText === 'string' && raw.replyText.trim().length > 0
      ? raw.replyText.trim().slice(0, 600)
      : 'Siap, ada yang bisa Aiko bantu lagi?';
  const needsConfirmation = raw.needsConfirmation === true;

  const toolCalls: ValidatedVoiceOutput['toolCalls'] = [];
  if (Array.isArray(raw.toolCalls)) {
    for (const tc of raw.toolCalls.slice(0, 8)) {
      if (!isPlainObject(tc)) continue;
      const tool = typeof tc.tool === 'string' ? tc.tool.trim() : '';
      if (!ALLOWED_VOICE_TOOLS.has(tool)) continue;
      const riskRaw = typeof tc.riskLevel === 'string' ? tc.riskLevel.trim() : 'medium';
      // Destructive tools are ALWAYS high risk regardless of model output
      const riskLevel: 'low' | 'medium' | 'high' = tool.startsWith('delete_')
        ? 'high'
        : ALLOWED_RISK_LEVELS.has(riskRaw)
          ? (riskRaw as 'low' | 'medium' | 'high')
          : 'medium';
      toolCalls.push({
        tool,
        args: isPlainObject(tc.args) ? tc.args : {},
        riskLevel,
        label: typeof tc.label === 'string' ? tc.label.trim().slice(0, 120) : tool,
      });
    }
  }

  return { transcript, replyText, needsConfirmation, toolCalls };
};

