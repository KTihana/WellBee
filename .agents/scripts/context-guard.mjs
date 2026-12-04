#!/usr/bin/env node
/**
 * WellBee Context & Progress Guard Hook (.agents/scripts/context-guard.mjs)
 *
 * Triggered automatically by Antigravity on SessionStart and PreInvocation.
 * - Skips subagents (only monitors the main Orchestrator conversation).
 * - Deduplicates alerts (at most once per 10 minutes per conversation) so it never
 *   spams multi-step tool loops.
 * - Measures active conversation transcript size (tokens & steps) and STATE.md / PROGRESS.md freshness.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const WORKSPACE = '/Users/tihanakrnac/Desktop/WellBee';
const WARN_TOKENS = 110_000;     // ~110K tokens: soft reminder to save & consider /compact or new chat after batch
const CRIT_TOKENS = 180_000;     // ~180K tokens: strong warning to save STATE.md + PROGRESS.md and start a fresh chat
const WARN_STEPS = 120;
const CRIT_STEPS = 180;
const STALE_MINUTES = 15;
const COOLDOWN_MS = 10 * 60 * 1000; // Only inject a reminder at most once per 10 minutes

function readStdinJson() {
  try {
    const raw = fs.readFileSync(0, 'utf8').trim();
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function getTranscriptStats(input) {
  const candidates = [];
  if (input.transcriptPath) {
    candidates.push(input.transcriptPath.replace(/transcript\.jsonl$/, 'transcript_full.jsonl'));
    candidates.push(input.transcriptPath);
  }
  if (input.conversationId) {
    const base = path.join(
      process.env.HOME || '/Users/tihanakrnac',
      '.gemini/antigravity/brain',
      input.conversationId,
      '.system_generated/logs'
    );
    candidates.push(path.join(base, 'transcript_full.jsonl'));
    candidates.push(path.join(base, 'transcript.jsonl'));
  }

  for (const file of candidates) {
    try {
      if (fs.existsSync(file)) {
        const stat = fs.statSync(file);
        const content = fs.readFileSync(file, 'utf8');
        const lines = content ? content.split('\n').filter(Boolean) : [];
        // Subagents have a SYSTEM_MESSAGE as their very first line instead of USER_INPUT
        const firstLine = lines[0] || '';
        const isSubagent = firstLine.includes('"type":"SYSTEM_MESSAGE"') && firstLine.includes('sender=');
        const estTokens = Math.round(stat.size / 4);
        return { bytes: stat.size, estTokens, steps: lines.length, isSubagent };
      }
    } catch {
      // ignore
    }
  }
  return { bytes: 0, estTokens: 0, steps: input.initialNumSteps || 0, isSubagent: false };
}

function getFileAgeMinutes(filePath) {
  try {
    const stat = fs.statSync(filePath);
    return Math.round((Date.now() - stat.mtimeMs) / 60000);
  } catch {
    return 999;
  }
}

const mode = process.argv[2] || 'pre';
const input = readStdinJson();
const { estTokens, steps, isSubagent } = getTranscriptStats(input);

// Never inject orchestrator state reminders into subagents
if (isSubagent) {
  process.stdout.write(JSON.stringify({}));
  process.exit(0);
}

if (mode === 'start') {
  process.stdout.write(
    JSON.stringify({
      injectSteps: [
        {
          systemMessage: {
            systemMessage: `[WellBee Harness Active] Start of session: Read STATE.md and PROGRESS.md first before taking action. Keep turns concise, delegate checks/builds to Tier 0/1 workers, update PROGRESS.md + STATE.md after every completed batch, and include the 1-line Context & Progress footer at the end of your reply.`
          }
        }
      ]
    })
  );
  process.exit(0);
}

const stateAgeMin = getFileAgeMinutes(path.join(WORKSPACE, 'STATE.md'));
const progressAgeMin = getFileAgeMinutes(path.join(WORKSPACE, 'PROGRESS.md'));
const maxAgeMin = Math.max(stateAgeMin, progressAgeMin);
const tokenK = Math.max(1, Math.round(estTokens / 1000));

const isCrit = estTokens >= CRIT_TOKENS || steps >= CRIT_STEPS;
const isWarn = !isCrit && (estTokens >= WARN_TOKENS || steps >= WARN_STEPS);
const isStale = maxAgeMin >= STALE_MINUTES && steps > 10;

if (!isCrit && !isWarn && !isStale) {
  process.stdout.write(JSON.stringify({}));
  process.exit(0);
}

// Cooldown check so we don't inject on every tool step within the same turn
const stampFile = path.join(os.tmpdir(), `wellbee-guard-${input.conversationId || 'default'}.json`);
try {
  if (fs.existsSync(stampFile)) {
    const prev = JSON.parse(fs.readFileSync(stampFile, 'utf8'));
    if (Date.now() - (prev.ts || 0) < COOLDOWN_MS && prev.level === (isCrit ? 'crit' : 'warn')) {
      process.stdout.write(JSON.stringify({}));
      process.exit(0);
    }
  }
} catch {
  // ignore
}

try {
  fs.writeFileSync(stampFile, JSON.stringify({ ts: Date.now(), level: isCrit ? 'crit' : 'warn' }));
} catch {
  // ignore
}

if (isCrit) {
  const userBanner = `> ⚠️ **Context Alert (~${tokenK}k tokens / ${steps} steps)**: Context is getting heavy. After this reply, **open a new chat** (or run \`/compact\`) and paste: \`Read STATE.md and PROGRESS.md and continue.\``;
  process.stdout.write(
    JSON.stringify({
      injectSteps: [
        {
          systemMessage: {
            systemMessage: `[CONTEXT CRITICAL: ~${tokenK}k tokens, ${steps} steps] Update STATE.md and PROGRESS.md in this turn and tell the user at the end of your reply to start a new chat (or run /compact) using: "Read STATE.md and PROGRESS.md and continue."`,
            metadata: { user_markdown: userBanner }
          }
        }
      ]
    })
  );
} else {
  const reason = isWarn
    ? `Context is at ~${tokenK}k tokens (${steps} steps).`
    : `STATE.md / PROGRESS.md haven't been updated in ${maxAgeMin}m.`;
  process.stdout.write(
    JSON.stringify({
      injectSteps: [
        {
          systemMessage: {
            systemMessage: `[Context & Progress Guard] ${reason} Update PROGRESS.md and STATE.md with latest results before finishing this turn, and include the Context & Progress status footer in your reply.`
          }
        }
      ]
    })
  );
}
