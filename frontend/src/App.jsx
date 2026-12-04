import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import Landing from './landing/Landing';
import AskNexora from './pages/AskNexora';
import Practice from './pages/Practice';
import AuthPage from './pages/AuthPage';
import DeveloperAIOverview from './pages/DeveloperAIOverview';
import MindMapPage from './pages/MindMapPage';
import LearningWorkspace, { RequireWorkspaceSession } from './pages/LearningWorkspace';
import LearningLibraryPage from './pages/LearningLibraryPage';
import LearningProgress from './pages/LearningProgress';
import MistakeCoach from './pages/MistakeCoach';
import { ThemeProvider } from './context/ThemeContext';

export default function App() {
  return (
    <ThemeProvider>
       <BrowserRouter>
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/auth" element={<AuthPage />} />
          <Route path="/ask" element={<AskNexora />} />
          <Route path="/workspace" element={<LearningWorkspace />} />
          <Route path="/materials" element={<LearningLibraryPage />} />
          <Route path="/progress" element={<RequireWorkspaceSession><LearningProgress /></RequireWorkspaceSession>} />
          <Route path="/mistake-coach" element={<MistakeCoach />} />
          <Route path="/practice" element={<Practice />} />
          <Route path="/mindmap" element={<MindMapPage />} />
          {import.meta.env.DEV && (
            <Route path="/developer" element={<DeveloperAIOverview />} />
          )}
          <Route path="*" element={<Navigate to={import.meta.env.DEV ? '/developer' : '/'} replace />} />
        </Routes>
       </BrowserRouter>
    </ThemeProvider>
  );
}
