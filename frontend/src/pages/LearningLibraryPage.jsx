import { Link } from 'react-router-dom';
import { ArrowLeft, BookOpen } from 'lucide-react';
import StudyMaterials from './StudyMaterials';
import { RequireWorkspaceSession } from './LearningWorkspace';

export default function LearningLibraryPage() {
  return <RequireWorkspaceSession><main className="learning-library-page"><header><Link to="/workspace"><ArrowLeft size={15}/> AI tutor</Link><span>YOUR LEARNING SPACE</span><h1>Study materials</h1><p>Your notes and resources, ready to bring into a question.</p></header><div><StudyMaterials /></div><footer><BookOpen size={14}/> Materials uploaded here can be selected in the tutor chat.</footer></main></RequireWorkspaceSession>;
}
