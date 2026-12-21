import { useEffect, useState } from 'react';
import type { Level, Mode, Settings, SettingsSnapshot, Thresholds } from '../../shared/types';

interface SettingsApi {
  get(): Promise<SettingsSnapshot>;
  set(p: Partial<Settings>): Promise<SettingsSnapshot>;
  preview(mode: Mode, level?: Level): void;
  resetPosition(): void;
  placeTarget(): void;
  openFile(): void;
  close(): void;
  onUpdate(cb: (s: SettingsSnapshot) => void): void;
}
const api: SettingsApi = (window as any).donSettings;

function Toggle({ label, on, onChange, hint }: { label: string; on: boolean; onChange: (v: boolean) => void; hint?: string }) {
  return (
    <label className="row toggle" title={hint}>
      <span>{label}</span>
      <button type="button" className={'switch' + (on ? ' on' : '')} onClick={() => onChange(!on)} aria-pressed={on}>
        {on ? 'ON' : 'OFF'}
      </button>
    </label>
  );
}

function Choice<T extends string | number>({ label, value, options, onChange }: { label: string; value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <div className="row choice">
      <span>{label}</span>
      <div className="seg">
        {options.map(([v, l]) => (
          <button type="button" key={String(v)} className={v === value ? 'sel' : ''} onClick={() => onChange(v)}>{l}</button>
        ))}
      </div>
    </div>
  );
}

const PREVIEWS: [string, Mode, Level?][] = [
  ['ENTER', 'WORKING', 'calm'], ['IMPATIENT', 'WORKING', 'impatient'], ['WHIP', 'WORKING', 'angry'],
  ['FURIOUS', 'WORKING', 'furious'], ['TANTRUM', 'WORKING', 'tantrum'], ['WAITING', 'WAITING'],
  ['BOW', 'COMPLETED'], ['ERROR', 'ERROR'],
];

export function SettingsMenu() {
  const [snap, setSnap] = useState<SettingsSnapshot | null>(null);
  const [tab, setTab] = useState<'main' | 'anger' | 'test'>('main');
  useEffect(() => { api.get().then(setSnap); api.onUpdate(setSnap); }, []);
  if (!snap) return <div className="panel loading">LOADING…</div>;
  const s = snap.settings, d = snap.diagnostics;
  const set = (p: Partial<Settings>) => api.set(p).then((n) => n && setSnap(n));
  const snoozed = s.snoozeUntil > Date.now();
  const setT = (k: keyof Thresholds, v: number) => set({ thresholds: { ...s.thresholds, [k]: v } });

  return (
    <div className="panel">
      <header>
        <div className="title"><svg className="hat" viewBox="0 0 40 34" width="26" height="22"><ellipse cx="20" cy="29" rx="18" ry="4" fill="#1d1720"/><path d="M10 29 L11 4 Q20 0 29 4 L30 29 Z" fill="#231c27" stroke="#1d1720" strokeWidth="2"/><rect x="10" y="21" width="20" height="5" fill="#f0bf4c"/></svg> The Ringmaster</div>
        <button type="button" className="x" onClick={() => api.close()} aria-label="Close">✕</button>
      </header>
      <nav>
        {(['main', 'anger', 'test'] as const).map((t) => (
          <button type="button" key={t} className={tab === t ? 'sel' : ''} onClick={() => setTab(t)}>
            {t === 'main' ? 'Setup' : t === 'anger' ? 'Anger' : 'Test'}
          </button>
        ))}
      </nav>

      {tab === 'main' && (
        <section>
          <Toggle label="COMPANION" on={s.enabled} onChange={(v) => set({ enabled: v, snoozeUntil: 0 })} />
          <div className="row">
            <span>BREAK</span>
            {snoozed
              ? <button type="button" className="btn" onClick={() => set({ snoozeUntil: 0 })}>BACK TO WORK</button>
              : <div className="seg">{[15, 60, 180].map((m) => (
                  <button type="button" key={m} onClick={() => set({ snoozeUntil: Date.now() + m * 60_000 })}>{m < 60 ? `${m}M` : `${m / 60}H`}</button>
                ))}</div>}
          </div>
          <Toggle label="MUTE TALK" on={s.muted} onChange={(v) => set({ muted: v })} />
          <Toggle label="SOUND FX" on={s.sound} onChange={(v) => set({ sound: v })} />
          <Choice label="SIZE" value={s.size} options={[[2, 'S'], [3, 'M'], [4, 'L']]} onChange={(v) => set({ size: v })} />
          <Choice label="INTENSITY" value={s.intensity} options={[[1, 'CHILL'], [2, 'SHOWMAN'], [3, 'LION TAMER']]} onChange={(v) => set({ intensity: v })} />
          <Choice label="TALK" value={s.dialogueFrequency} options={[[1, 'RARE'], [2, 'SOME'], [3, 'LOTS']]} onChange={(v) => set({ dialogueFrequency: v })} />
          <Choice label="HOME SIDE" value={s.edge} options={[['left', 'LEFT'], ['right', 'RIGHT']]} onChange={(v) => set({ edge: v })} />
          <Toggle label="PATROL TO BUILD STATUS" on={s.patrol} onChange={(v) => set({ patrol: v })} hint="Walk over to Claude's build status, whip it, walk back, repeat" />
          <Toggle label="FOLLOW MY WINDOW" on={s.followWindow} onChange={(v) => set({ followWindow: v })} hint="Aim at the same spot inside the window you sent your prompt from, even if you move it" />
          <div className="row">
            <span>WHIP TARGET {s.target ? '' : <em className="hint">(not set)</em>}</span>
            <button type="button" className="btn primary" onClick={() => api.placeTarget()}>SET TARGET</button>
          </div>
          <div className="row"><span>POSITION</span><button type="button" className="btn" onClick={() => api.resetPosition()}>RESET</button></div>
          <div className="row">
            <span>BOSS NAME</span>
            <input value={s.bossName} maxLength={20} placeholder="AUTO" onChange={(e) => set({ bossName: e.target.value.toUpperCase() })} />
          </div>
          <Toggle label="IDLE REMINDER" on={s.nagWhenIdle} onChange={(v) => set({ nagWhenIdle: v })} hint="Briefly pop in about a minute after Claude finishes and nobody has sent a new prompt. Off by default." />
          <Toggle label="PEEK WHEN IDLE" on={s.peek} onChange={(v) => set({ peek: v })} hint="Occasionally peeks in while Claude is idle" />
          <Toggle label="LAUNCH AT LOGIN" on={s.launchAtLogin} onChange={(v) => set({ launchAtLogin: v })} hint={snap.isPackaged ? '' : 'Works in the built .app'} />
          <Toggle label="DOCK ICON" on={s.showInDock} onChange={(v) => set({ showInDock: v })} />
        </section>
      )}

      {tab === 'anger' && (
        <section>
          <p className="note">SECONDS OF NON-STOP CLAUDE ACTIVITY BEFORE EACH MOOD. WAITING FOR YOU RESETS THE CLOCK.</p>
          {([['impatient', 'IMPATIENT'], ['angry', 'WHIP OUT'], ['furious', 'FURIOUS'], ['tantrum', 'TANTRUM']] as const).map(([k, l]) => (
            <div className="row" key={k}>
              <span>{l}</span>
              <input type="number" min={0} max={3600} value={s.thresholds[k]} onChange={(e) => setT(k, Number(e.target.value))} />
            </div>
          ))}
          <div className="row">
            <span>IGNORE QUICK</span>
            <input type="number" min={0} max={10} step={0.5} value={s.enterDelayMs / 1000} onChange={(e) => set({ enterDelayMs: Math.round(Number(e.target.value) * 1000) })} />
          </div>
          <button type="button" className="btn wide" onClick={() => set({ thresholds: { impatient: 8, angry: 20, furious: 40, tantrum: 60 }, enterDelayMs: 1500 })}>DEFAULTS</button>
        </section>
      )}

      {tab === 'test' && (
        <section>
          <p className="note">PREVIEW EACH ANIMATION. REAL CLAUDE EVENTS TAKE OVER AGAIN AFTERWARDS.</p>
          <div className="grid">
            {PREVIEWS.map(([l, m, lv]) => <button type="button" key={l} className="btn" onClick={() => api.preview(m, lv)}>{l}</button>)}
          </div>
          <div className="diag">
            <div>HOOKS: {d.hooksInstalled ? <b className="ok">INSTALLED</b> : <b className="bad">NOT INSTALLED</b>}</div>
            {d.claudeWhipHooksFound && <div className="bad">OLD CLAUDE WHIP HOOKS FOUND</div>}
            <div>EVENTS: {d.eventsReceived} · REJECTED: {d.eventsRejected}</div>
            <div>ACTIVE SESSIONS: {d.activeSessions}</div>
            <div>FOCUS STOLEN: <b className={d.focusEvents ? 'bad' : 'ok'}>{d.focusEvents}</b></div>
          </div>
          <div className="note">WHY DID HE APPEAR? LATEST ACTIVITY:</div>
          <div className="diag log">{d.log.length ? d.log.slice(-6).map((l, i) => <div key={i}>{l.replace(/^\d{4}-\d\d-\d\dT/, '').replace(/\.\d+Z/, '')}</div>) : <div>(nothing yet)</div>}</div>
          <button type="button" className="btn wide" onClick={() => api.openFile()}>OPEN PREFS FILE</button>
          <div className="ver">v{snap.version}</div>
        </section>
      )}
    </div>
  );
}
