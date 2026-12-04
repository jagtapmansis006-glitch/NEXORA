import { NavLink } from 'react-router-dom';
import { Activity, Hexagon } from 'lucide-react';

export default function Sidebar({ isOpen, onClose }) {
  return (
    <>
      {isOpen && <div className="fixed inset-0 bg-black/60 z-40 lg:hidden" onClick={onClose} />}
      <aside className={`site-sidebar fixed top-0 left-0 z-50 h-full w-56 bg-surface-1 border-r border-border flex flex-col transition-transform duration-200 ease-out lg:translate-x-0 lg:static lg:z-auto ${isOpen ? 'translate-x-0' : '-translate-x-full'}`}>
        <NavLink to="/developer" onClick={onClose} className="h-14 flex items-center gap-2.5 px-4 border-b border-border shrink-0 no-underline">
          <div className="w-7 h-7 rounded-md bg-accent/10 border border-accent/20 flex items-center justify-center"><Hexagon className="w-3.5 h-3.5 text-accent" strokeWidth={2.25} /></div>
          <div className="flex flex-col min-w-0"><span className="text-sm font-semibold tracking-tight text-text-primary leading-none">NEXORA</span><span className="text-[10px] text-text-muted leading-none mt-0.5 truncate">Developer console</span></div>
        </NavLink>
        <nav className="flex-1 py-3 px-2" aria-label="Developer navigation">
          <NavLink to="/developer" onClick={onClose} className={({ isActive }) => `flex items-center gap-2.5 px-2.5 py-2 rounded-md text-[13px] no-underline ${isActive ? 'bg-surface-3 text-text-primary font-medium' : 'text-text-secondary hover:text-text-primary hover:bg-surface-2'}`}>
            <Activity className="w-3.5 h-3.5 text-accent" strokeWidth={1.75} /><span>AI service</span>
          </NavLink>
        </nav>
        <div className="border-t border-border p-3 text-[11px] text-text-muted">Visible in development builds</div>
      </aside>
    </>
  );
}
