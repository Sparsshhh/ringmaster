import { createRoot } from 'react-dom/client';
import './retro.css';
import { SettingsMenu } from './SettingsMenu';

createRoot(document.getElementById('root')!).render(<SettingsMenu />);
window.addEventListener('keydown', (e) => { if (e.key === 'Escape') (window as any).donSettings?.close(); });
