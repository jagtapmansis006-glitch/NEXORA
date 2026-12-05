import { useCallback, useEffect, useRef, useState } from 'react';
import { BookOpen, FileText, LoaderCircle, Trash2, UploadCloud } from 'lucide-react';
import { deleteDocument, getDocuments, uploadDocument } from '../services/api';

function unwrapDocuments(result) {
  if (Array.isArray(result)) return result;
  return result?.documents || result?.items || [];
}

function documentName(document) {
  return document.name || document.filename || document.original_filename || document.title || 'Study material';
}

export default function StudyMaterials({ compact = false }) {
  const inputRef = useRef(null);
  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [message, setMessage] = useState('');

  const loadDocuments = useCallback(async () => {
    setLoading(true);
    try {
      setDocuments(unwrapDocuments(await getDocuments()));
      setMessage('');
    } catch (err) {
      setMessage(err?.message || 'Your study materials could not be loaded right now. Please try again.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadDocuments(); }, [loadDocuments]);

  const handleFiles = async (event) => {
    const files = Array.from(event.target.files || []);
    event.target.value = '';
    if (!files.length) return;
    setUploading(true);
    setMessage('');
    try {
      for (let index = 0; index < files.length; index += 1) {
        setProgress(0);
        await uploadDocument(files[index], setProgress);
      }
      await loadDocuments();
    } catch (err) {
      setMessage(err?.message || 'A file could not be added. Check the file and try again.');
    } finally {
      setUploading(false);
      setProgress(0);
    }
  };

  const removeDocument = async (document) => {
    if (!document.id || uploading) return;
    try {
      await deleteDocument(document.id);
      setDocuments((current) => current.filter((item) => item.id !== document.id));
    } catch (err) {
      setMessage(err?.message || 'This material could not be removed right now. Please try again.');
    }
  };

  const visibleDocuments = compact ? documents.slice(0, 3) : documents;

  return (
    <section className="study-materials rounded-2xl border border-border bg-surface-1 overflow-hidden">
      <div className="flex items-center justify-between gap-3 px-4 sm:px-5 py-4 border-b border-border">
        <div className="flex items-center gap-3 min-w-0">
          <span className="w-9 h-9 rounded-xl bg-accent/10 text-accent flex items-center justify-center shrink-0"><BookOpen size={17} /></span>
          <div className="min-w-0"><h2 className="text-sm font-semibold text-text-primary">Study materials</h2><p className="text-xs text-text-muted mt-0.5">Build your learning library</p></div>
        </div>
        <label className={`inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-accent text-white text-xs font-medium cursor-pointer hover:opacity-90 ${uploading ? 'opacity-60 pointer-events-none' : ''}`}>
          {uploading ? <LoaderCircle size={14} className="animate-spin" /> : <UploadCloud size={14} />}
          <span>{uploading ? `${progress}%` : 'Add materials'}</span>
          <input ref={inputRef} type="file" className="sr-only" multiple accept=".pdf,.doc,.docx,.ppt,.pptx,.txt,.md,.png,.jpg,.jpeg,.webp" onChange={handleFiles} disabled={uploading} />
        </label>
      </div>

      {uploading && <div className="h-1 bg-surface-2"><div className="h-full bg-accent transition-[width]" style={{ width: `${progress}%` }} /></div>}
      {message && <p role="status" className="px-5 pt-3 text-xs text-warning">{message}</p>}

      {loading ? (
        <div className="p-7 flex items-center justify-center gap-2 text-xs text-text-muted"><LoaderCircle size={14} className="animate-spin" /> Loading your library…</div>
      ) : visibleDocuments.length ? (
        <ul className="divide-y divide-border">
          {visibleDocuments.map((document, index) => (
            <li key={document.id || `${documentName(document)}-${index}`} className="flex items-center gap-3 px-4 sm:px-5 py-3">
              <span className="w-8 h-8 rounded-lg bg-surface-2 text-text-muted flex items-center justify-center shrink-0"><FileText size={15} /></span>
              <div className="min-w-0 flex-1"><p className="text-sm text-text-primary truncate">{documentName(document)}</p><p className="text-[11px] text-text-muted mt-0.5">{document.type || document.content_type || 'Learning material'}</p></div>
              {!compact && <button type="button" onClick={() => removeDocument(document)} className="p-2 rounded-md text-text-muted hover:text-danger hover:bg-surface-2" aria-label={`Remove ${documentName(document)}`}><Trash2 size={14} /></button>}
            </li>
          ))}
        </ul>
      ) : (
        <div className="px-5 py-8 text-center">
          <UploadCloud size={20} className="mx-auto text-text-muted" />
          <p className="mt-2 text-sm text-text-primary">Your library is ready for its first resource</p>
          <p className="mt-1 text-xs text-text-muted">Add PDFs, textbooks, slides, notes, or images of handwritten pages.</p>
        </div>
      )}
      {compact && documents.length > 3 && <p className="px-5 py-3 border-t border-border text-xs text-text-muted">And {documents.length - 3} more in your library</p>}
    </section>
  );
}
