import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FileSearch, Search, Filter, ArrowRight } from 'lucide-react';
import { useApp } from '../context/AppContext';
import StatusBadge from '../components/common/StatusBadge';
import EmptyState from '../components/common/EmptyState';

export default function KnowledgeBase() {
  const { evidence, setSelectedEvidence } = useApp();
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [severityFilter, setSeverityFilter] = useState('all');

  const filtered = evidence.filter((ev) => {
    const matchesSearch =
      !search ||
      ev.source.toLowerCase().includes(search.toLowerCase()) ||
      ev.excerpt.toLowerCase().includes(search.toLowerCase()) ||
      ev.service.toLowerCase().includes(search.toLowerCase());
    const matchesSeverity =
      severityFilter === 'all' || ev.severity === severityFilter;
    return matchesSearch && matchesSeverity;
  });

  return (
    <div className="h-full overflow-y-auto">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 space-y-5">
        <div className="cinematic-page-head">
          <h2 className="text-lg font-semibold text-text-primary">Evidence Explorer</h2>
          <p className="text-sm text-text-muted mt-0.5">
            Browse logs, metrics and traces linked to investigations
          </p>
          <div className="evidence-3d-art" aria-hidden="true">
            <svg viewBox="0 0 360 260" role="presentation">
              <defs>
                <linearGradient id="prismTop" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#ddcdfa"/><stop offset="1" stopColor="#9065da"/></linearGradient>
                <linearGradient id="prismFront" x1="0" y1="0" x2="0.9" y2="1"><stop stopColor="#a277ec"/><stop offset="1" stopColor="#5a2baa"/></linearGradient>
                <linearGradient id="prismSide" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#522b95"/><stop offset="1" stopColor="#2e1d4b"/></linearGradient>
                <linearGradient id="prismPage" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#f6f1ff"/><stop offset="1" stopColor="#c8b5e8"/></linearGradient>
                <filter id="prismShadow" x="-50%" y="-50%" width="200%" height="220%"><feGaussianBlur stdDeviation="12"/></filter>
              </defs>
              <ellipse cx="184" cy="220" rx="100" ry="15" fill="#3e1e76" opacity=".2" filter="url(#prismShadow)"/>
              <ellipse cx="182" cy="134" rx="146" ry="54" fill="none" stroke="#582ca5" strokeOpacity=".36" strokeWidth="1" transform="rotate(-18 182 134)"/>
              <ellipse cx="182" cy="134" rx="128" ry="43" fill="none" stroke="#9472cf" strokeOpacity=".55" strokeWidth="1" transform="rotate(28 182 134)"/>
              <g className="evidence-prism-float">
                <path d="M103 70l74-34 82 25-74 37z" fill="url(#prismTop)" stroke="#e7ddf8" strokeWidth="1.5"/>
                <path d="M103 70l82 28v91l-82-29z" fill="url(#prismFront)" stroke="#dccef5" strokeWidth="1.5"/>
                <path d="M185 98l74-37v91l-74 37z" fill="url(#prismSide)" stroke="#b79be8" strokeWidth="1.5"/>
                <path d="M122 79l55-25 58 18-55 28z" fill="#f0e9fc" opacity=".54"/>
                <path d="M118 111l47 16m-47 2l47 16m-47 2l35 12" fill="none" stroke="#e7ddf8" strokeOpacity=".76" strokeWidth="3" strokeLinecap="round"/>
                <path d="M200 112l40-20m-40 31l40-20m-40 31l40-20" fill="none" stroke="#aa89e3" strokeOpacity=".66" strokeWidth="2" strokeLinecap="round"/>
                <path d="M164 43l13-7 82 25-13 7z" fill="#ebe0ff" opacity=".9"/>
              </g>
              <circle cx="78" cy="94" r="5" fill="#6233b3"/><circle cx="286" cy="174" r="4" fill="#734cb6"/>
              <path d="M62 94h-17m241 80h20" stroke="#512898" strokeOpacity=".58" strokeWidth="1"/>
            </svg>
            <span>TRACE / 01</span>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-text-muted" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search sources, services, excerpts…"
              className="w-full pl-9 pr-3 py-2 rounded-lg bg-surface-1 border border-border text-sm text-text-primary placeholder:text-text-muted focus:outline-none focus:border-accent/40"
            />
          </div>
          <div className="flex items-center gap-2">
            <Filter className="w-3.5 h-3.5 text-text-muted" />
            <select
              value={severityFilter}
              onChange={(e) => setSeverityFilter(e.target.value)}
              className="bg-surface-1 border border-border rounded-lg text-sm text-text-primary px-3 py-2 focus:outline-none focus:border-accent/40"
            >
              <option value="all">All severities</option>
              <option value="error">Error</option>
              <option value="warning">Warning</option>
              <option value="info">Info</option>
            </select>
          </div>
        </div>

        <div className="rounded-lg border border-border bg-surface-1 overflow-hidden">
          {filtered.length === 0 ? (
            <EmptyState
              icon={FileSearch}
              title="No evidence found"
              description="Evidence items linked to AI findings will appear here."
            />
          ) : (
            <ul className="divide-y divide-border">
              {filtered.map((ev) => (
                <li key={ev.id} className="evidence-row">
                  <button
                    onClick={() => setSelectedEvidence(ev)}
                    className="evidence-row-content"
                  >
                    <div className="w-8 h-8 rounded-md bg-surface-2 border border-border flex items-center justify-center shrink-0 mt-0.5">
                      <FileSearch className="w-3.5 h-3.5 text-text-muted" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="text-sm font-medium text-text-primary truncate">{ev.source}</p>
                        <StatusBadge severity={ev.severity} size="xs" />
                      </div>
                      <p className="text-xs text-text-muted mt-0.5">
                        {ev.service} · {new Date(ev.timestamp).toLocaleString()}
                      </p>
                      <p className="text-xs text-text-secondary mt-1.5 font-mono line-clamp-2">{ev.excerpt}</p>
                    </div>
                  </button>
                  <button
                    type="button"
                    className="evidence-pin-action"
                    title="Highlight part of the excerpt first to pin only that selection"
                    onClick={() => {
                      const selectedText = window.getSelection()?.toString().trim();
                      const linkedEvidence = selectedText ? { ...ev, excerpt: selectedText } : ev;
                      setSelectedEvidence(linkedEvidence);
                      navigate('/workspace', { state: { evidenceId: ev.id, evidenceExcerpt: linkedEvidence.excerpt } });
                    }}
                  >
                    Pin to investigation <ArrowRight className="w-3 h-3" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
