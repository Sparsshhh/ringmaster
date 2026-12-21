// Fallback filter for hook.sh when jq isn't installed: reads the hook event
// JSON on stdin and prints only the allowed metadata fields.
'use strict';
const KEEP = ['hook_event_name', 'session_id', 'transcript_path', 'tool_name', 'tool_use_id',
  'notification_type', 'source', 'reason', 'trigger', 'is_interrupt'];
let raw = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', (c) => { raw += c; });
process.stdin.on('end', () => {
  try {
    const o = JSON.parse(raw);
    const out = {};
    for (const k of KEEP) if (o[k] !== undefined && o[k] !== null && o[k] !== '') out[k] = o[k];
    if (o.cwd) out.project = String(o.cwd).split('/').pop();
    if (o.error !== undefined && o.error !== null) out.has_error = true;
    process.stdout.write(JSON.stringify(out));
  } catch { /* print nothing */ }
});
