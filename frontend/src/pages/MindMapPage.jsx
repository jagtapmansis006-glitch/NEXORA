import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ReactFlow,
  Background, BackgroundVariant, Handle, MarkerType,
  Position,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import {
  Activity, ArrowRight, ArrowUpRight, BookOpen, Brain,
  Check, CheckCircle2, ChevronDown, CircleHelp, Compass,
  FileText, Focus, GitBranch, GraduationCap, Layers3, LoaderCircle,
  LockKeyhole, Maximize2, Minus, Network, Plus, RefreshCw, Search,
  Sparkles, Target, X,
} from 'lucide-react';
import {
  fetchConceptDetails, fetchKnowledgeGapAnalysis, fetchKnowledgeGraph,
  fetchStudentProgress, generateLearningPath, requestConceptAction,
} from '../services/mindmapApi';
import './mindmap.css';

const STATUS = {
  mastered: { label: 'Mastered', color: '#58d6ad' },
  learning: { label: 'Learning', color: '#8a7cff' },
  weak: { label: 'Weak', color: '#ffad68' },
  'not-learned': { label: 'Not yet learned', color: '#8991a8' },
  prerequisite: { label: 'Prerequisite', color: '#53c7e8' },
};
const ALL_FILTERS = Object.keys(STATUS);
const actionOptions = [
  { id: 'explain', label: 'Explain this concept', icon: Sparkles },
  { id: 'prerequisites', label: 'Review prerequisites', icon: GitBranch },
  { id: 'practice', label: 'Generate practice questions', icon: BookOpen },
  { id: 'diagnostic', label: 'Start diagnostic quiz', icon: Target },
];

const statusText = (status) => STATUS[status]?.label || status;

function applyNodeChanges(changes, currentNodes) {
  return changes.reduce((nodes, change) => {
    if (change.type === 'remove') return nodes.filter((node) => node.id !== change.id);
    if (change.type === 'add') return [...nodes, change.item];
    if (change.type === 'replace') return nodes.map((node) => node.id === change.id ? change.item : node);
    return nodes.map((node) => {
      if (node.id !== change.id) return node;
      if (change.type === 'position') return { ...node, position: change.position || node.position, dragging: change.dragging };
      if (change.type === 'select') return { ...node, selected: change.selected };
      if (change.type === 'dimensions') return { ...node, measured: change.dimensions, resizing: change.resizing };
      return node;
    });
  }, currentNodes);
}

export default function MindMapPage() {
  const [graph, setGraph] = useState({ nodes: [], edges: [], isDemo: false, unavailable: false });
  const [gaps, setGaps] = useState({ rootConceptIds: [] });
  const [path, setPath] = useState([]);
  const [progress, setProgress] = useState([]);
  const [selectedId, setSelectedId] = useState('entropy');
  const [details, setDetails] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [filters, setFilters] = useState(ALL_FILTERS);
  const [focusMode, setFocusMode] = useState(false);
  const [flowNodes, setFlowNodes] = useState([]);
  const [flowEdges, setFlowEdges] = useState([]);
  const [flowInstance, setFlowInstance] = useState(null);
  const [graphZoom, setGraphZoom] = useState(1);
  const [expandedPath, setExpandedPath] = useState('path-1');
  const [completedSteps, setCompletedSteps] = useState([]);
  const [activeAction, setActiveAction] = useState(null);
  const [actionBusy, setActionBusy] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [nextGraph, nextGaps, nextPath, nextProgress] = await Promise.all([
        fetchKnowledgeGraph(), fetchKnowledgeGapAnalysis(), generateLearningPath(), fetchStudentProgress(),
      ]);
      const normalizedNodes = (nextGraph.nodes || []).map((node, index) => ({
        ...node,
        x: Number.isFinite(node.x) ? node.x : 140 + (index % 4) * 225,
        y: Number.isFinite(node.y) ? node.y : 150 + Math.floor(index / 4) * 190,
        related: node.related || [], prerequisites: node.prerequisites || [],
      }));
      setGraph({ ...nextGraph, isDemo: Boolean(nextGraph.isDemo), unavailable: Boolean(nextGraph.unavailable), nodes: normalizedNodes });
      setFlowNodes(normalizedNodes.map((node) => ({ id: node.id, type: 'concept', position: { x: node.x, y: node.y }, data: node })));
      setFlowEdges((nextGraph.edges || []).map(([source, target]) => ({
        id: `${source}-${target}`, source, target, type: 'smoothstep',
        markerEnd: { type: MarkerType.ArrowClosed, width: 13, height: 13 },
        style: { stroke: 'rgba(128,137,177,.38)', strokeWidth: 1.5 },
      })));
      setSelectedId((current) => normalizedNodes.some((node) => node.id === current) ? current : normalizedNodes[0]?.id || null);
      setGaps(nextGaps);
      setPath(nextPath.steps || []);
      setProgress(nextProgress.weeklyProgress || []);
    } catch (requestError) {
      setError(requestError.message || 'MindMap data could not be loaded.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  useEffect(() => {
    if (!selectedId) { setDetails(null); return; }
    let current = true;
    setDetailLoading(true);
    fetchConceptDetails(selectedId)
      .then((concept) => { if (current) setDetails(concept); })
      .catch(() => { if (current) setDetails(null); })
      .finally(() => { if (current) setDetailLoading(false); });
    return () => { current = false; };
  }, [selectedId]);

  const selected = flowNodes.find((node) => node.id === selectedId)?.data || graph.nodes.find((node) => node.id === selectedId);
  const relatedIds = useMemo(() => {
    if (!selectedId) return new Set();
    return new Set(graph.edges.filter(([a, b]) => a === selectedId || b === selectedId).flatMap(([a, b]) => [a, b]));
  }, [graph.edges, selectedId]);

  const visibleNodes = flowNodes.filter(({ data: node }) => {
    const matchesStatus = filters.includes(node.status);
    const matchesSearch = !query || node.label.toLowerCase().includes(query.toLowerCase());
    return matchesStatus && matchesSearch;
  });
  const visibleIds = new Set(visibleNodes.map((node) => node.id));
  const conceptsMastered = graph.nodes.filter((node) => node.status === 'mastered').length;
  const conceptsWeak = graph.nodes.filter((node) => node.status === 'weak').length;
  const conceptsNew = graph.nodes.filter((node) => node.status === 'not-learned').length;
  const averageMastery = graph.nodes.length ? Math.round(graph.nodes.reduce((sum, node) => sum + node.mastery, 0) / graph.nodes.length) : 0;

  const zoomIn = () => flowInstance?.zoomIn({ duration: 180 });
  const zoomOut = () => flowInstance?.zoomOut({ duration: 180 });
  const fitGraph = () => flowInstance?.fitView({ padding: .16, duration: 250 });
  const resetGraph = () => {
    setFlowNodes(graph.nodes.map((node) => ({ id: node.id, type: 'concept', position: { x: node.x, y: node.y }, data: node })));
    setFocusMode(false); setQuery(''); setFilters(ALL_FILTERS);
    window.setTimeout(() => flowInstance?.fitView({ padding: .16, duration: 250 }), 0);
  };

  const toggleFilter = (filter) => setFilters((current) => current.includes(filter) ? current.filter((item) => item !== filter) : [...current, filter]);

  const handleAction = async (action) => {
    if (!selected) return;
    setActionBusy(true);
    try {
      const result = await requestConceptAction(action, selected.id);
      setActiveAction({ action, result });
    } catch (actionError) {
      setActiveAction({ action, result: { mode: 'error', message: actionError.message || 'This action could not be started.' } });
    } finally {
      setActionBusy(false);
    }
  };

  const focusNodes = focusMode && selectedId ? relatedIds : null;

  return (
    <main className="mm-app">
      <aside className="mm-sidebar">
        <Link to="/" className="mm-brand"><span className="mm-brand-mark"><Network size={19} /></span><span><b>NEXORA</b><small>MINDMAP INTELLIGENCE</small></span></Link>
        <div className="mm-sidebar-section"><small>WORKSPACE</small>
          <a className="active" href="#graph" title="Knowledge graph"><Network size={16} /> Knowledge graph</a>
          <a href="#gaps" title="Knowledge gaps"><GitBranch size={16} /> Knowledge gaps</a>
          <a href="#path" title="Learning path"><Compass size={16} /> Learning path</a>
          <a href="#analytics" title="Analytics"><Activity size={16} /> Analytics</a>
        </div>
        <div className="mm-sidebar-bottom">
          <div className="mm-demo-card"><span><Sparkles size={15} /></span><b>{graph.isDemo ? 'DEMO WORKSPACE' : 'COMING SOON'}</b><p>{graph.isDemo ? 'Sample concepts and progress are shown for preview.' : 'Knowledge map endpoints are not yet connected to the backend.'}</p></div>
          <Link to="/workspace" className="mm-back-chat"><ArrowUpRight size={14} /> Back to AI tutor</Link>
        </div>
      </aside>

      <div className="mm-main">
        <header className="mm-topbar">
          <div className="mm-breadcrumb"><span>Learning intelligence</span><b>/</b><strong>MindMap</strong><span className={`mm-demo-pill ${graph.isDemo ? '' : 'live'}`}>{graph.isDemo ? 'DEMO DATA' : graph.unavailable ? 'COMING SOON' : 'LIVE DATA'}</span></div>
          <nav className="mm-mobile-nav" aria-label="MindMap sections"><a href="#graph">Graph</a><a href="#gaps">Gaps</a><a href="#path">Learning path</a><a href="#analytics">Analytics</a></nav>
          <div className="mm-top-actions"><button type="button" onClick={loadData} disabled={loading}><RefreshCw size={14} className={loading ? 'mm-spin' : ''} /> Refresh data</button><Link to="/practice"><GraduationCap size={15} /> Practice</Link></div>
        </header>

        <div className="mm-scroll-area">
          <section className="mm-overview" id="graph">
            <div className="mm-page-heading"><div><div className="mm-eyebrow"><span className="mm-live-dot" /> PERSONALIZED KNOWLEDGE SYSTEM</div><h1>See how your learning connects.</h1><p>Explore concepts, uncover gaps, and choose what to learn next.</p></div><div className="mm-overall-progress"><div className="mm-ring" style={{ '--progress': `${averageMastery}%` }}><span>{averageMastery}<small>%</small></span></div><div><small>OVERALL MASTERY</small><b>Learning momentum</b></div></div></div>
            <div className="mm-summary-strip">
              <Summary label="Concepts identified" value={graph.nodes.length} icon={Layers3} tone="violet" />
              <Summary label="Mastered" value={conceptsMastered} icon={CheckCircle2} tone="green" />
              <Summary label="Need attention" value={conceptsWeak} icon={Target} tone="amber" />
              <Summary label="Not yet learned" value={conceptsNew} icon={CircleHelp} tone="blue" />
              <Summary label="Knowledge gaps" value={gaps.rootConceptIds.length} icon={GitBranch} tone="rose" />
            </div>
          </section>

          <section className="mm-graph-section mm-section-shell">
            <div className="mm-section-head"><div><div className="mm-section-eyebrow">EXPLORE YOUR KNOWLEDGE</div><h2>Concept map</h2><p>Drag concepts to arrange them. Select a node to explore its connections.</p></div><div className="mm-graph-head-actions"><span className="mm-demo-label"><i /> {graph.isDemo ? 'Sample graph' : 'Connected graph'}</span><button type="button" onClick={() => setFocusMode((value) => !value)} className={focusMode ? 'is-on' : ''}><Focus size={14} /> {focusMode ? 'Exit focus' : 'Focus mode'}</button></div></div>
            <div className="mm-graph-toolbar">
              <label className="mm-search"><Search size={15} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Find a concept…" />{query && <button type="button" onClick={() => setQuery('')} aria-label="Clear search"><X size={13} /></button>}</label>
              <div className="mm-filter-row"><span>Filter</span>{ALL_FILTERS.map((filter) => <button type="button" key={filter} className={filters.includes(filter) ? 'selected' : ''} onClick={() => toggleFilter(filter)}><i style={{ '--status-color': STATUS[filter].color }} />{STATUS[filter].label}</button>)}</div>
              <div className="mm-graph-controls"><button type="button" onClick={zoomOut} aria-label="Zoom out"><Minus size={14} /></button><span>{Math.round(graphZoom * 100)}%</span><button type="button" onClick={zoomIn} aria-label="Zoom in"><Plus size={14} /></button><button type="button" onClick={fitGraph} aria-label="Fit graph to screen" title="Fit to screen"><Maximize2 size={14} /></button><button type="button" onClick={resetGraph} title="Reset graph"><RefreshCw size={14} /></button></div>
            </div>
            {error && <div className="mm-error" role="alert"><CircleHelp size={16} /><span>{error}</span><button type="button" onClick={loadData}>Try again</button></div>}
            <div className="mm-graph-layout">
              <div className={`mm-graph-canvas ${focusMode ? 'focus-mode' : ''}`}>
                <div className="mm-canvas-grid" />
                {loading ? <GraphSkeleton /> : graph.nodes.length ? (
                  <div className="mm-flow-wrap" role="application" aria-label="Interactive concept graph">
                    <ReactFlow
                      nodes={visibleNodes.map((node) => {
                        const connected = !selectedId || relatedIds.has(node.id);
                        const emphasized = !focusNodes || focusNodes.has(node.id);
                        return { ...node, selected: node.id === selectedId, className: [connected ? 'connected' : 'dimmed', emphasized ? '' : 'focus-dimmed'].join(' '), style: { opacity: emphasized ? 1 : .14 } };
                      })}
                      edges={flowEdges.filter((edge) => visibleIds.has(edge.source) && visibleIds.has(edge.target)).map((edge) => {
                        const connected = !selectedId || edge.source === selectedId || edge.target === selectedId;
                        return { ...edge, style: { stroke: connected ? 'rgba(137,120,255,.72)' : 'rgba(128,137,177,.16)', strokeWidth: connected && selectedId ? 2 : 1.4, opacity: connected ? 1 : .55 } };
                      })}
                      nodeTypes={mindMapNodeTypes}
                      onNodesChange={(changes) => setFlowNodes((current) => applyNodeChanges(changes, current))}
                      onNodeClick={(_, node) => setSelectedId(node.id)}
                      onPaneClick={() => setSelectedId(null)}
                      onInit={setFlowInstance}
                      onMove={(_, viewport) => setGraphZoom(viewport.zoom)}
                      fitView
                      fitViewOptions={{ padding: .16 }}
                      minZoom={.35}
                      maxZoom={1.8}
                      nodesDraggable
                      nodesConnectable={false}
                      elementsSelectable
                      panOnDrag
                      zoomOnScroll
                    >
                      <Background variant={BackgroundVariant.Lines} gap={38} size={1} color="rgba(165,173,211,.045)" />
                    </ReactFlow>
                  </div>
                ) : <div className="mm-empty-graph"><Network size={26} /><b>{graph.unavailable ? 'Knowledge map coming soon' : 'No concepts match your filters.'}</b>{graph.unavailable ? <p>MindMap backend endpoints are not connected yet. Check Learning progress for live mastery data.</p> : <button type="button" onClick={resetGraph}>Reset filters</button>}</div>}
                <div className="mm-canvas-legend">{Object.entries(STATUS).map(([key, value]) => <span key={key}><i style={{ '--status-color': value.color }} />{value.label}</span>)}</div>
                <span className="mm-canvas-hint">Scroll to zoom · drag canvas to pan</span>
              </div>
              <ConceptPanel concept={selected} details={details} nodes={graph.nodes} isDemo={graph.isDemo} loading={detailLoading} onSelect={setSelectedId} onAction={handleAction} actionBusy={actionBusy} onDismiss={() => setSelectedId(null)} />
            </div>
          </section>

          <section id="gaps" className="mm-lower-section">
            <SectionHeader eyebrow="FIND THE ROOT OF THE CONFUSION" title="Knowledge gaps" subtitle="A dependency view shows where a small review can unlock more concepts." />
            <GapVisualization nodes={graph.nodes} edges={graph.edges} roots={gaps.rootConceptIds} pathSteps={path} isDemo={graph.isDemo} onSelect={setSelectedId} />
          </section>

          <section id="path" className="mm-lower-section mm-path-section">
            <SectionHeader eyebrow="A SUGGESTED NEXT SEQUENCE" title="Your learning path" subtitle="A demo sequence organized around prerequisites and practice." />
            <LearningPath steps={path} completedSteps={completedSteps} expandedPath={expandedPath} isDemo={graph.isDemo} onExpand={setExpandedPath} onComplete={(id) => setCompletedSteps((current) => current.includes(id) ? current : [...current, id])} onSelect={setSelectedId} />
          </section>

          <section id="analytics" className="mm-lower-section mm-analytics-section">
            <SectionHeader eyebrow="PATTERNS OVER TIME" title="Learning analytics" subtitle={graph.isDemo ? 'Illustrative indicators from sample data. Not connected to a student account.' : 'Learning indicators returned by the connected student progress service.'} />
            <Analytics nodes={graph.nodes} progress={progress} averageMastery={averageMastery} isDemo={graph.isDemo} />
          </section>
          <footer className="mm-footer"><span>NEXORA MINDMAP INTELLIGENCE</span><span>{graph.isDemo ? 'DEMONSTRATION DATA · FRONTEND PREVIEW' : graph.unavailable ? 'COMING SOON · NO BACKEND MINDMAP ROUTE' : 'CONNECTED KNOWLEDGE DATA'}</span></footer>
        </div>
      </div>
      {activeAction && <ActionModal item={activeAction} onClose={() => setActiveAction(null)} />}
    </main>
  );
}

function Summary({ label, value, icon: Icon, tone }) {
  return <div className={`mm-summary ${tone}`}><span className="mm-summary-icon"><Icon size={15} /></span><div><small>{label}</small><b>{value}</b></div></div>;
}

const mindMapNodeTypes = { concept: ConceptFlowNode };

function ConceptFlowNode({ data, selected }) {
  const status = STATUS[data.status] || STATUS.learning;
  return <div className={`mm-flow-node ${selected ? 'selected' : ''}`} style={{ '--node-color': status.color }} title={`${data.label} · ${status.label} · ${data.mastery}% mastery`}>
    <Handle type="target" position={Position.Left} isConnectable={false} />
    <div className="mm-flow-node-head"><i /><b>{data.label}</b><strong>{data.mastery}%</strong></div>
    <div className="mm-flow-node-meta"><span>{status.label}</span><span>{(data.related || []).length} related</span></div>
    <div className="mm-flow-node-track"><i style={{ width: `${data.mastery}%` }} /></div>
    <Handle type="source" position={Position.Right} isConnectable={false} />
  </div>;
}

function GraphSkeleton() {
  return <div className="mm-skeletons" aria-label="Loading concept graph"><i /><i /><i /><i /><i /><i /></div>;
}

function ConceptPanel({ concept, details, nodes, isDemo, loading, onSelect, onAction, actionBusy, onDismiss }) {
  if (!concept) return <aside className="mm-concept-panel mm-panel-empty"><button className="mm-panel-close" onClick={onDismiss} aria-label="Close concept panel"><X size={15} /></button><span><Network size={21} /></span><b>Select a concept</b><p>Choose a node to see its mastery, relationships, prerequisites, and suggested next actions.</p></aside>;
  const info = details || concept;
  return <aside className="mm-concept-panel">
    <div className="mm-panel-top"><span className="mm-panel-kicker">CONCEPT DETAILS</span><button className="mm-panel-close" onClick={onDismiss} aria-label="Close concept panel"><X size={15} /></button></div>
    {loading ? <div className="mm-detail-skeleton"><i /><i /><i /><i /><i /></div> : <>
      <div className="mm-concept-heading"><span className="mm-concept-icon" style={{ '--node-color': STATUS[concept.status]?.color }}><Brain size={19} /></span><div><h3>{concept.label}</h3><span className="mm-status-chip" style={{ '--node-color': STATUS[concept.status]?.color }}><i />{statusText(concept.status)}</span></div></div>
      <p className="mm-concept-description">{info.description}</p>
      <div className="mm-mastery-block"><div><span>Mastery estimate</span><b>{concept.mastery}%</b></div><div className="mm-detail-track"><i style={{ width: `${concept.mastery}%`, background: STATUS[concept.status]?.color }} /></div><small>Demo estimate · not a verified assessment</small></div>
      <DetailList title="Related concepts" items={info.related?.map((id) => ({ id, label: nodes.find((node) => node.id === id)?.label || idToLabel(id, concept) })) || []} onSelect={onSelect} empty="No related concepts in sample data." />
      <DetailList title="Prerequisites" items={info.prerequisites?.map((id) => ({ id, label: nodes.find((node) => node.id === id)?.label || idToLabel(id, concept) })) || []} onSelect={onSelect} empty="No prerequisite listed in sample data." />
      <PanelBullets title="Common mistakes" items={info.mistakes || []} />
      <div className="mm-source-list"><small>SUPPORTING REFERENCES{isDemo ? ' · DEMO' : ''}</small>{(info.sources || []).map((source) => <span key={source}><FileText size={13} />{source}</span>)}</div>
      <div className="mm-recommended"><small>RECOMMENDED NEXT ACTIONS</small>{(info.actions || []).map((action) => <div key={action}><ArrowDownRight size={13} />{action}</div>)}</div>
      <div className="mm-panel-actions"><small>FRONTEND DEMONSTRATION</small>{actionOptions.map(({ id, label, icon: Icon }) => <button type="button" key={id} onClick={() => onAction(id)} disabled={actionBusy}><Icon size={14} />{label}<ArrowRight size={13} /></button>)}</div>
      <p className="mm-no-ai-note"><LockKeyhole size={12} /> Actions show integration states only. No AI answer is generated here.</p>
    </>}
  </aside>;
}

function idToLabel(id, current) {
  return current.relatedLabels?.[id] || id.split('-').map((word) => word[0]?.toUpperCase() + word.slice(1)).join(' ');
}

function DetailList({ title, items, onSelect, empty }) {
  return <div className="mm-detail-list"><small>{title}</small>{items.length ? <div>{items.map(({ id, label }) => <button type="button" key={id} onClick={() => onSelect(id)}>{label}<ArrowUpRight size={12} /></button>)}</div> : <p>{empty}</p>}</div>;
}

function PanelBullets({ title, items }) {
  return <div className="mm-panel-bullets"><small>{title}</small>{items.map((item) => <p key={item}><i />{item}</p>)}</div>;
}

function SectionHeader({ eyebrow, title, subtitle }) {
  return <div className="mm-lower-heading"><span>{eyebrow}</span><h2>{title}</h2><p>{subtitle}</p></div>;
}

function GapVisualization({ nodes, edges, roots, pathSteps, isDemo, onSelect }) {
  const lookup = Object.fromEntries(nodes.map((node) => [node.id, node]));
  const rootNodes = roots.map((id) => lookup[id]).filter(Boolean);
  const rootIds = new Set(rootNodes.map((node) => node.id));
  const downstreamIds = roots.flatMap((root) => edges.filter(([a, b]) => a === root || b === root).map(([a, b]) => a === root ? b : a));
  const weakIds = nodes.filter((node) => node.status === 'weak' || node.status === 'not-learned').map((node) => node.id);
  const gapConcepts = [...new Set([...rootNodes.map((node) => node.id), ...downstreamIds, ...weakIds])].slice(0, 6);
  const positions = [{ x: 55, y: 74 }, { x: 245, y: 74 }, { x: 435, y: 74 }, { x: 625, y: 74 }, { x: 245, y: 232 }, { x: 435, y: 232 }];
  const layout = gapConcepts.map((id, index) => ({ id, ...positions[index] }));
  const gapIds = new Set(gapConcepts);
  const gapEdges = edges.filter(([a, b]) => gapIds.has(a) && gapIds.has(b));
  const pathTitles = pathSteps.slice(0, 4).map((step) => step.title);
  return <div className="mm-gap-card"><div className="mm-gap-top"><div><span className="mm-gap-icon"><GitBranch size={17} /></span><div><b>Dependency chain</b><small>{isDemo ? 'Sample weak concepts and missing prerequisites' : 'Weak concepts and missing prerequisites'}</small></div></div><span className="mm-gap-demo">{isDemo ? 'DEMO ANALYSIS' : 'CONNECTED ANALYSIS'}</span></div>
    <div className="mm-gap-graph"><svg viewBox="0 0 880 430" aria-label="Knowledge gap dependency graph">{gapEdges.map(([a, b]) => { const pa = layout.find((item) => item.id === a); const pb = layout.find((item) => item.id === b); return <path key={`${a}-${b}`} className={roots.includes(a) || roots.includes(b) ? 'root-edge' : ''} d={`M ${pa.x + 60} ${pa.y + 35} C ${(pa.x + pb.x) / 2} ${pa.y + 35}, ${(pa.x + pb.x) / 2} ${pb.y + 35}, ${pb.x} ${pb.y + 35}`} />; })}{layout.map(({ id, x, y }) => { const node = lookup[id]; if (!node) return null; const root = roots.includes(id); return <g key={id} transform={`translate(${x} ${y})`} className="mm-gap-node" role="button" tabIndex="0" onClick={() => onSelect(id)} onKeyDown={(e) => { if (e.key === 'Enter') onSelect(id); }}><rect width="128" height="70" rx="11" className={root ? 'root' : ''} /><circle cx="15" cy="17" r="4" fill={STATUS[node.status]?.color} /><text x="26" y="21">{node.label.length > 15 ? `${node.label.slice(0, 14)}…` : node.label}</text><text className="gap-caption" x="14" y="44">{root ? 'ROOT GAP' : statusText(node.status).toUpperCase()}</text><text className="gap-mastery" x="114" y="44" textAnchor="end">{node.mastery}%</text></g>; })}</svg>
      <div className="mm-gap-explainer"><div><i className="root-dot" /><b>Root gap</b><p>Foundational concepts worth reviewing first.</p></div><ArrowRight size={16} /><div><i className="downstream-dot" /><b>Downstream concepts</b><p>Topics that rely on those foundations.</p></div></div>
    </div>
    <div className="mm-gap-order"><span>{isDemo ? 'DEMO LEARNING ORDER' : 'SUGGESTED LEARNING ORDER'}</span><b>{pathTitles.map((title, index) => <span className="mm-gap-order-step" key={`${title}-${index}`}>{index > 0 && <ArrowRight size={13} />}{title}</span>)}</b><button type="button" onClick={() => { document.getElementById('path')?.scrollIntoView({ behavior: 'smooth' }); }}>View learning path <ArrowUpRight size={13} /></button></div>
  </div>;
}

function LearningPath({ steps, completedSteps, expandedPath, isDemo, onExpand, onComplete, onSelect }) {
  const completedCount = steps.filter((step) => completedSteps.includes(step.id) || step.state === 'completed').length;
  return <div className="mm-path-card"><div className="mm-path-summary"><div><span className="mm-path-icon"><Compass size={18} /></span><div><b>{steps[0]?.title || 'Personalized learning sequence'}</b><small>{isDemo ? 'Suggested from sample knowledge gaps' : 'Suggested from your learning progress'}</small></div></div><div className="mm-path-progress"><b>{completedCount}<small> / {steps.length}</small></b><span>steps complete</span></div></div><div className="mm-path-track"><i style={{ width: `${steps.length ? completedCount / steps.length * 100 : 0}%` }} /></div>
    <div className="mm-path-steps">{steps.map((step, index) => { const done = completedSteps.includes(step.id) || step.state === 'completed'; const current = !done && (steps.findIndex((item) => !completedSteps.includes(item.id) && item.state !== 'completed') === index); const expanded = expandedPath === step.id; return <article className={`mm-path-step ${done ? 'completed' : ''} ${current ? 'current' : ''}`} key={step.id}><button className="mm-path-step-head" type="button" onClick={() => onExpand(expanded ? '' : step.id)}><span className="mm-path-step-index">{done ? <Check size={14} /> : `0${index + 1}`}</span><span className="mm-path-step-copy"><b>{step.title}</b><small>{done ? 'Completed' : current ? 'CURRENT STEP' : 'UP NEXT'} <i /> {step.duration}</small></span><ChevronDown size={15} className={expanded ? 'expanded' : ''} /></button>{expanded && <div className="mm-path-step-detail"><p>{step.explanation}</p><div><button type="button" className="mm-path-start" onClick={() => { onSelect(step.conceptId); document.getElementById('graph')?.scrollIntoView({ behavior: 'smooth' }); }}>{done ? 'Review concept' : current ? 'Start learning' : 'Preview concept'} <ArrowRight size={13} /></button>{current && !done && <button type="button" className="mm-mark-complete" onClick={() => onComplete(step.id)}>Mark complete <Check size={13} /></button>}</div></div>}</article>; })}</div>
  </div>;
}

function Analytics({ nodes, progress, averageMastery, isDemo }) {
  const counts = ALL_FILTERS.map((status) => ({ status, count: nodes.filter((node) => node.status === status).length }));
  const maxCount = Math.max(1, ...counts.map((item) => item.count));
  const pointX = (index) => 50 + index * 65;
  const pointY = (value) => 155 - value * 1.2;
  const path = progress.map((point, index) => `${index ? 'L' : 'M'} ${pointX(index)} ${pointY(point.value)}`).join(' ');
  return <div className="mm-analytics-grid"><article className="mm-analytics-card mm-trend-card"><div className="mm-chart-title"><div><span>MASTERY TREND</span><b>Learning progress over time</b></div><span className="mm-chart-badge">{isDemo ? 'DEMO' : 'LIVE'}</span></div><div className="mm-chart-area"><svg viewBox="0 0 560 190" role="img" aria-label={`${isDemo ? 'Sample' : 'Student'} learning progress chart`}><defs><linearGradient id="mindmap-trend-gradient" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#8775ff" stopOpacity=".28" /><stop offset="1" stopColor="#8775ff" stopOpacity="0" /></linearGradient></defs>{[35,75,115,155].map((y) => <g key={y}><line x1="46" y1={y} x2="548" y2={y} /><text x="4" y={y + 4}>{Math.round((155 - y) / 1.2)}%</text></g>)}{progress.length > 1 && <path className="mm-trend-area" d={`${path} L ${pointX(progress.length - 1)} 165 L ${pointX(0)} 165 Z`} />}<path className="mm-trend-line" d={path} />{progress.map((point, index) => <g key={point.label}><circle cx={pointX(index)} cy={pointY(point.value)} r="4" /><text className="week" x={pointX(index)} y="184" textAnchor="middle">{point.label}</text></g>)}</svg></div><div className="mm-chart-foot"><span><i /> {isDemo ? 'Demonstration learning progress' : 'Student learning progress'}</span><b>{isDemo ? `+${progress.length ? progress.at(-1).value - progress[0].value : 0}% over sample period` : 'Connected progress data'}</b></div></article>
    <article className="mm-analytics-card"><div className="mm-chart-title"><div><span>CONCEPT DISTRIBUTION</span><b>Current learning states</b></div><span className="mm-chart-badge">{nodes.length} TOTAL</span></div><div className="mm-distribution">{counts.map(({ status, count }) => <div className="mm-distribution-row" key={status}><span><i style={{ '--status-color': STATUS[status].color }} />{statusText(status)}</span><div><i style={{ width: `${count / maxCount * 100}%`, background: STATUS[status].color }} /></div><b>{count}</b></div>)}</div><div className="mm-average"><div className="mm-average-mark"><Activity size={16} /></div><div><small>AVERAGE MASTERY</small><b>{averageMastery}%</b></div><span>Across demo concepts</span></div></article>
  </div>;
}

function ActionModal({ item, onClose }) {
  const actionLabel = actionOptions.find((action) => action.id === item.action)?.label || 'Action';
  return <div className="mm-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}><section className="mm-action-modal" role="dialog" aria-modal="true" aria-labelledby="mm-action-title"><button type="button" className="mm-modal-close" onClick={onClose} aria-label="Close"><X size={17} /></button><span className="mm-modal-icon"><Sparkles size={19} /></span><span className="mm-modal-eyebrow">FRONTEND DEMONSTRATION</span><h2 id="mm-action-title">{actionLabel}</h2><p>{item.result.message}</p><div className="mm-modal-status"><i />{item.result.mode === 'error' ? 'Could not connect' : 'Ready for backend integration'}</div><button className="mm-modal-done" type="button" onClick={onClose}>Got it</button></section></div>;
}
