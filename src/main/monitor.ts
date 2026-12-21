// Headless debug monitor: same server, registry and director as the app, but
// prints events and states instead of drawing. Run it INSTEAD of the app:
//   npm run build:main && npm run monitor
import { ActivityServer } from './activityServer';
import { SessionRegistry } from './sessionRegistry';
import { MoodDirector } from './moodDirector';
import { SOCKET_PATH } from './paths';

const t0 = Date.now();
const ts = () => `+${((Date.now() - t0) / 1000).toFixed(2)}s`.padStart(9);
const registry = new SessionRegistry({ log: (...a) => console.log(ts(), '[registry]', ...a) });
const director = new MoodDirector(registry);
director.on('state', (s) => console.log(ts(), '🎩', s.mode.padEnd(11), [s.level, s.project && `project=${s.project}`, s.sessions && `sessions=${s.sessions}`, s.tool && `tool=${s.tool}`, s.waitingReason, s.errorKind, s.othersBusy && 'others-busy'].filter(Boolean).join(' ')));
registry.on('moment', (m) => console.log(ts(), '   moment', m.type));
const server = new ActivityServer({
  socketPath: SOCKET_PATH,
  log: (...a) => console.log(ts(), '[server]', ...a),
  onReject: (why) => console.log(ts(), '   rejected:', why),
  onEvent: (e) => {
    console.log(ts(), '📨', e.hook_event_name.padEnd(18), e.session_id.slice(0, 8), [e.tool_name, e.notification_type, e.source, e.reason, e.is_interrupt && 'interrupt', e.has_error && 'error', e.pid && `pid=${e.pid}`].filter(Boolean).join(' '));
    console.log(ts(), '   fields received:', Object.keys(e).join(','));
    registry.handle(e);
  },
});
server.start().catch((e) => { console.error(e.message); process.exit(1); });
const quit = () => { server.stop(); registry.dispose(); director.dispose(); process.exit(0); };
process.on('SIGINT', quit);
process.on('SIGTERM', quit);
