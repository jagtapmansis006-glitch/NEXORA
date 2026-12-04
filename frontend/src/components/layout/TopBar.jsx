import { Menu, Sun, Moon } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';

export default function TopBar({ title, breadcrumb, onMenuClick }) {
  const { theme, setTheme } = useTheme();
  return (
    <header className="site-topbar h-14 shrink-0 border-b border-border bg-surface-1/80 backdrop-blur-sm flex items-center gap-4 px-4 lg:px-6">
      <button
        onClick={onMenuClick}
        className="lg:hidden p-1.5 rounded-md text-text-secondary hover:text-text-primary hover:bg-surface-2 transition-colors"
        aria-label="Open menu"
      >
        <Menu className="w-5 h-5" />
      </button>

      <div className="flex-1 min-w-0">
        {breadcrumb && (
          <div className="text-xs text-text-muted mb-0.5 truncate">{breadcrumb}</div>
        )}
        <h1 className="text-sm font-medium text-text-primary truncate">{title}</h1>
      </div>

      <button
        type="button"
        onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
        className="theme-toggle inline-flex items-center gap-2 px-2.5 py-1.5 rounded-md border border-border bg-surface-2 text-text-secondary text-xs hover:text-text-primary hover:border-surface-4 transition-colors"
        aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
        title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
      >
        {theme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
        <span className="hidden sm:inline">{theme === 'dark' ? 'Light theme' : 'Dark theme'}</span>
      </button>
    </header>
  );
}
