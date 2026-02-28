/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Activity, 
  AlertTriangle, 
  CheckCircle2, 
  ChevronRight, 
  Clock, 
  FileText, 
  Layers, 
  LayoutDashboard, 
  Network, 
  ShieldAlert,
  Terminal,
  Users,
  Upload,
  MessageSquare,
  Eye,
  Check,
  X,
  UserCircle,
  GraduationCap,
  Image as ImageIcon,
  Send,
  Plus,
  Maximize2
} from 'lucide-react';
import { ROADMAP_DATA, RISK_DATA, RoadmapItem } from './data';

const CATEGORY_COLORS = {
  Setup: 'text-blue-500',
  Deployment: 'text-emerald-500',
  Integration: 'text-orange-500',
  Analysis: 'text-purple-500',
  Documentation: 'text-amber-500',
  Defense: 'text-rose-500',
};

type DeliverableStatus = 'Pending' | 'Submitted' | 'Reviewed' | 'Approved' | 'Needs Revision';

interface DeliverableState {
  week_id: string;
  status: DeliverableStatus;
  file_name?: string;
  advisor_remark?: string;
  updated_at?: string;
}

export default function App() {
  const [activeTab, setActiveTab] = useState<'overview' | 'roadmap' | 'risks' | 'docs' | 'concepts' | 'gallery' | 'chat'>('overview');
  const [role, setRole] = useState<'student' | 'advisor'>('student');
  const [deliverables, setDeliverables] = useState<Record<string, DeliverableState>>({});
  const [projectDoc, setProjectDoc] = useState<{ content: string; grade: string; advisor_remark: string }>({ content: "", grade: "", advisor_remark: "" });
  const [concepts, setConcepts] = useState<Array<{ id: number; title: string; description: string; updated_at: string }>>([]);
  const [gallery, setGallery] = useState<Array<{ id: number; url: string; caption: string; type: string; updated_at: string }>>([]);
  const [messages, setMessages] = useState<Array<{ id: number; role: string; text: string; timestamp: string }>>([]);
  const [selectedItem, setSelectedItem] = useState<RoadmapItem | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [remarkInput, setRemarkInput] = useState('');
  const [chatInput, setChatInput] = useState('');
  
  const socketRef = useRef<WebSocket | null>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);
  const galleryFileInputRef = useRef<HTMLInputElement>(null);
  const deliverableFileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    // Fetch initial state
    fetch('/api/deliverables')
      .then(res => res.json())
      .then(data => {
        const stateMap: Record<string, DeliverableState> = {};
        data.forEach((d: any) => {
          stateMap[d.week_id] = d;
        });
        setDeliverables(stateMap);
      });

    fetch('/api/project-docs')
      .then(res => res.json())
      .then(data => setProjectDoc(data));

    fetch('/api/concepts')
      .then(res => res.json())
      .then(data => setConcepts(data));

    fetch('/api/gallery')
      .then(res => res.json())
      .then(data => setGallery(data));

    fetch('/api/messages')
      .then(res => res.json())
      .then(data => setMessages(data));

    // Setup WebSocket
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const socket = new WebSocket(`${protocol}//${window.location.host}`);
    socketRef.current = socket;

    socket.onmessage = (event) => {
      const data = JSON.parse(event.data);
      if (data.type === 'STATE_UPDATED') {
        const { week_id, ...rest } = data.payload;
        setDeliverables(prev => ({
          ...prev,
          [week_id]: { ...prev[week_id], week_id, ...rest }
        }));
      } else if (data.type === 'DOC_UPDATED') {
        setProjectDoc(prev => ({ ...prev, content: data.payload.content }));
      } else if (data.type === 'DOC_GRADED') {
        setProjectDoc(prev => ({ ...prev, grade: data.payload.grade, advisor_remark: data.payload.advisor_remark }));
      } else if (data.type === 'CONCEPT_ADDED') {
        setConcepts(prev => [data.payload, ...prev]);
      } else if (data.type === 'GALLERY_ITEM_ADDED') {
        setGallery(prev => [data.payload, ...prev]);
      } else if (data.type === 'MESSAGE_RECEIVED') {
        setMessages(prev => [...prev, data.payload]);
      }
    };

    return () => socket.close();
  }, []);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, activeTab]);

  const submitDeliverable = (week_id: string, fileName: string) => {
    socketRef.current?.send(JSON.stringify({
      type: 'SUBMIT_DELIVERABLE',
      payload: { week_id, file_name: fileName }
    }));
    setIsModalOpen(false);
  };

  const reviewDeliverable = (week_id: string, status: DeliverableStatus, remark: string) => {
    socketRef.current?.send(JSON.stringify({
      type: 'REVIEW_DELIVERABLE',
      payload: { week_id, status, advisor_remark: remark }
    }));
    setIsModalOpen(false);
    setRemarkInput('');
  };

  const updateDoc = (content: string) => {
    socketRef.current?.send(JSON.stringify({
      type: 'UPDATE_DOC',
      payload: { content }
    }));
  };

  const gradeDoc = (grade: string, remark: string) => {
    socketRef.current?.send(JSON.stringify({
      type: 'GRADE_DOC',
      payload: { grade, advisor_remark: remark }
    }));
  };

  const addConcept = (title: string, description: string) => {
    socketRef.current?.send(JSON.stringify({
      type: 'ADD_CONCEPT',
      payload: { title, description }
    }));
  };

  const addGalleryItem = (url: string, caption: string) => {
    socketRef.current?.send(JSON.stringify({
      type: 'ADD_GALLERY_ITEM',
      payload: { url, caption }
    }));
  };

  const handleFileUpload = async (file: File, type: 'gallery' | 'deliverable', week_id?: string) => {
    const formData = new FormData();
    formData.append('file', file);

    try {
      const res = await fetch('/api/upload', {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();
      
      if (type === 'gallery') {
        const caption = prompt("Enter a caption for this image:");
        if (caption) addGalleryItem(data.url, caption);
      } else if (type === 'deliverable' && week_id) {
        submitDeliverable(week_id, data.url);
      }
    } catch (err) {
      console.error("Upload failed:", err);
      alert("Upload failed. Please try again.");
    }
  };

  const sendMessage = (text: string) => {
    if (!text.trim()) return;
    socketRef.current?.send(JSON.stringify({
      type: 'SEND_MESSAGE',
      payload: { role, text }
    }));
    setChatInput('');
  };

  const progress = useMemo(() => {
    const total = ROADMAP_DATA.length;
    const approved = Object.values(deliverables).filter((d: DeliverableState) => d.status === 'Approved').length;
    return Math.round((approved / total) * 100);
  }, [deliverables]);

  return (
    <div className="min-h-screen flex flex-col">
      {/* Role Switcher Overlay */}
      <div className="fixed top-4 right-4 z-50 flex bg-ink text-bg rounded-full p-1 border border-bg/20 shadow-xl">
        <button 
          onClick={() => setRole('student')}
          className={`flex items-center gap-2 px-4 py-1.5 rounded-full transition-all ${role === 'student' ? 'bg-accent text-bg' : 'opacity-50 hover:opacity-100'}`}
        >
          <UserCircle size={14} />
          <span className="font-mono text-[10px] uppercase font-bold tracking-widest">Student</span>
        </button>
        <button 
          onClick={() => setRole('advisor')}
          className={`flex items-center gap-2 px-4 py-1.5 rounded-full transition-all ${role === 'advisor' ? 'bg-accent text-bg' : 'opacity-50 hover:opacity-100'}`}
        >
          <GraduationCap size={14} />
          <span className="font-mono text-[10px] uppercase font-bold tracking-widest">Advisor</span>
        </button>
      </div>

      {/* Header Section */}
      <header className="relative border-b border-line bg-ink text-bg overflow-hidden">
        {/* Editorial Background Element */}
        <div className="absolute top-0 right-0 w-1/2 h-full opacity-10 pointer-events-none">
          <h1 className="text-[30vw] font-bold leading-none select-none translate-x-1/4 -translate-y-1/4">5G</h1>
        </div>

        <div className="relative p-8 md:p-12 max-w-7xl mx-auto flex flex-col md:flex-row justify-between items-start md:items-end gap-8">
          <div className="flex-1">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-3 h-3 bg-accent rounded-full animate-pulse shadow-[0_0_15px_rgba(242,125,38,0.5)]" />
              <span className="font-mono text-[11px] uppercase tracking-[0.3em] font-bold text-accent">Mission Control v2.0</span>
            </div>
            
            <h1 className="text-6xl md:text-8xl font-bold tracking-tighter uppercase leading-[0.85] mb-8">
              Open RAN <br />
              <span className="text-accent italic font-serif lowercase tracking-normal">Campus Scale-Testbed</span>
            </h1>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-8 border-t border-white/10 pt-8">
              <div className="space-y-1">
                <span className="meta-label">Lead Engineers</span>
                <p className="font-serif italic text-2xl">Esubalew Tamirat & Semalign Markos</p>
              </div>
              <div className="space-y-1">
                <span className="meta-label">Project Advisor</span>
                <p className="font-serif italic text-2xl">Dr. Ephrem Teshale</p>
              </div>
            </div>
          </div>

          <div className="w-full md:w-80 space-y-6">
            <div className="glass-panel p-6 bg-white/5 border-white/10">
              <div className="flex justify-between items-end mb-3">
                <span className="col-header text-white/40">Project Completion</span>
                <span className="data-value text-2xl text-accent">{progress}%</span>
              </div>
              <div className="h-2 w-full bg-white/10 overflow-hidden rounded-full">
                <motion.div 
                  className="h-full bg-accent shadow-[0_0_10px_rgba(242,125,38,0.5)]"
                  initial={{ width: 0 }}
                  animate={{ width: `${progress}%` }}
                  transition={{ duration: 1.5, ease: "circOut" }}
                />
              </div>
              <div className="mt-4 flex justify-between text-[9px] font-mono uppercase tracking-widest opacity-40">
                <span>Phase 01</span>
                <span>Phase 04</span>
              </div>
            </div>
            
            <div className="flex gap-4">
              <div className="flex-1 p-4 border border-white/10 text-center">
                <span className="block text-[10px] uppercase opacity-40 mb-1">Status</span>
                <span className="block font-mono text-xs text-emerald-500 font-bold">OPERATIONAL</span>
              </div>
              <div className="flex-1 p-4 border border-white/10 text-center">
                <span className="block text-[10px] uppercase opacity-40 mb-1">Uptime</span>
                <span className="block font-mono text-xs">99.9%</span>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Navigation */}
      <nav className="border-b border-line flex overflow-x-auto bg-white/50 backdrop-blur-sm sticky top-0 z-40">
        <button 
          onClick={() => setActiveTab('overview')}
          className={`px-8 py-4 flex items-center gap-2 transition-all whitespace-nowrap border-r border-line/10 ${activeTab === 'overview' ? 'bg-ink text-bg' : 'hover:bg-line/5'}`}
        >
          <Terminal size={18} />
          <span className="font-mono text-xs uppercase tracking-widest font-bold">Overview</span>
        </button>
        <button 
          onClick={() => setActiveTab('roadmap')}
          className={`px-8 py-4 flex items-center gap-2 transition-all whitespace-nowrap border-r border-line/10 ${activeTab === 'roadmap' ? 'bg-ink text-bg' : 'hover:bg-line/5'}`}
        >
          <LayoutDashboard size={18} />
          <span className="font-mono text-xs uppercase tracking-widest font-bold">Roadmap</span>
        </button>
        <button 
          onClick={() => setActiveTab('docs')}
          className={`px-8 py-4 flex items-center gap-2 transition-all whitespace-nowrap ${activeTab === 'docs' ? 'bg-ink text-bg' : 'hover:bg-line/5'}`}
        >
          <FileText size={18} />
          <span className="font-mono text-xs uppercase tracking-widest font-bold">Project Document</span>
        </button>
        <button 
          onClick={() => setActiveTab('concepts')}
          className={`px-8 py-4 flex items-center gap-2 transition-all whitespace-nowrap ${activeTab === 'concepts' ? 'bg-ink text-bg' : 'hover:bg-line/5'}`}
        >
          <Network size={18} />
          <span className="font-mono text-xs uppercase tracking-widest font-bold">Concepts</span>
        </button>
        <button 
          onClick={() => setActiveTab('gallery')}
          className={`px-8 py-4 flex items-center gap-2 transition-all whitespace-nowrap ${activeTab === 'gallery' ? 'bg-ink text-bg' : 'hover:bg-line/5'}`}
        >
          <ImageIcon size={18} />
          <span className="font-mono text-xs uppercase tracking-widest font-bold">Gallery</span>
        </button>
        <button 
          onClick={() => setActiveTab('chat')}
          className={`px-8 py-4 flex items-center gap-2 transition-all whitespace-nowrap ${activeTab === 'chat' ? 'bg-ink text-bg' : 'hover:bg-line/5'}`}
        >
          <MessageSquare size={18} />
          <span className="font-mono text-xs uppercase tracking-widest font-bold">Advisor Chat</span>
        </button>
        <button 
          onClick={() => setActiveTab('risks')}
          className={`px-8 py-4 flex items-center gap-2 transition-all whitespace-nowrap ${activeTab === 'risks' ? 'bg-ink text-bg' : 'hover:bg-line/5'}`}
        >
          <ShieldAlert size={18} />
          <span className="font-mono text-xs uppercase tracking-widest font-bold">Risks</span>
        </button>
      </nav>

      {/* Main Content */}
      <main className="flex-1 p-6 md:p-8 overflow-auto">
        <AnimatePresence mode="wait">
          {activeTab === 'overview' && (
            <motion.div 
              key="overview"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="max-w-5xl mx-auto space-y-16 py-12"
            >
              <section className="grid md:grid-cols-2 gap-16 items-center">
                <div className="space-y-6">
                  <span className="meta-label">The Challenge</span>
                  <h2 className="text-5xl font-bold tracking-tighter uppercase leading-none">
                    Bridging the <br />
                    <span className="text-accent">Connectivity Gap</span>
                  </h2>
                  <p className="font-serif text-xl italic opacity-70 leading-relaxed">
                    "Our mission is to deploy a fully functional, campus-scale 5G Open RAN testbed that serves as a foundation for future research in network slicing and edge computing."
                  </p>
                  <div className="flex gap-4 pt-4">
                    <div className="px-4 py-2 bg-ink text-bg font-mono text-[10px] uppercase tracking-widest">Open5GS</div>
                    <div className="px-4 py-2 bg-ink text-bg font-mono text-[10px] uppercase tracking-widest">srsRAN</div>
                    <div className="px-4 py-2 bg-ink text-bg font-mono text-[10px] uppercase tracking-widest">ZMQ</div>
                  </div>
                </div>
                <div className="relative aspect-square bg-ink/5 border border-line/10 p-8 flex items-center justify-center overflow-hidden">
                  <Network size={200} className="text-accent opacity-10 absolute -right-10 -bottom-10" />
                  <div className="relative z-10 space-y-8">
                    <div className="flex items-center gap-6">
                      <div className="w-16 h-16 rounded-full border border-accent flex items-center justify-center">
                        <span className="font-mono text-xl font-bold">01</span>
                      </div>
                      <div>
                        <h4 className="font-bold uppercase tracking-tight">Disaggregation</h4>
                        <p className="text-xs opacity-60">Decoupling hardware and software for vendor neutrality.</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-6">
                      <div className="w-16 h-16 rounded-full border border-accent flex items-center justify-center">
                        <span className="font-mono text-xl font-bold">02</span>
                      </div>
                      <div>
                        <h4 className="font-bold uppercase tracking-tight">Virtualization</h4>
                        <p className="text-xs opacity-60">Running network functions as software on COTS hardware.</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-6">
                      <div className="w-16 h-16 rounded-full border border-accent flex items-center justify-center">
                        <span className="font-mono text-xl font-bold">03</span>
                      </div>
                      <div>
                        <h4 className="font-bold uppercase tracking-tight">Intelligence</h4>
                        <p className="text-xs opacity-60">AI-driven optimization via the RIC (RAN Intelligent Controller).</p>
                      </div>
                    </div>
                  </div>
                </div>
              </section>

              <section className="grid md:grid-cols-3 gap-8">
                <div className="p-8 border border-line/10 space-y-4">
                  <Layers size={32} className="text-accent" />
                  <h3 className="text-xl font-bold uppercase tracking-tight">Core Network</h3>
                  <p className="text-sm opacity-60 leading-relaxed">Implementation of Open5GS for the 5G Core (5GC), providing the control and user plane functions.</p>
                </div>
                <div className="p-8 border border-line/10 space-y-4">
                  <Network size={32} className="text-accent" />
                  <h3 className="text-xl font-bold uppercase tracking-tight">Access Network</h3>
                  <p className="text-sm opacity-60 leading-relaxed">Utilizing srsRAN for the gNodeB (gNB) implementation, supporting both physical and simulated environments.</p>
                </div>
                <div className="p-8 border border-line/10 space-y-4">
                  <ShieldAlert size={32} className="text-accent" />
                  <h3 className="text-xl font-bold uppercase tracking-tight">Security</h3>
                  <p className="text-sm opacity-60 leading-relaxed">Ensuring secure communication between O-RAN components via standardized interfaces (O1, E2, A1).</p>
                </div>
              </section>
            </motion.div>
          )}
          {activeTab === 'roadmap' && (
            <motion.div 
              key="roadmap"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="max-w-7xl mx-auto grid lg:grid-cols-[1fr_300px] gap-8"
            >
              <div>
                <div className="hidden md:grid grid-cols-[80px_1fr_1fr_1fr_120px] p-4 border-b border-line/40 mb-2">
                  <span className="col-header">Week</span>
                  <span className="col-header">Action Item</span>
                  <span className="col-header">Deliverable</span>
                  <span className="col-header">Advisor Remark</span>
                  <span className="col-header text-right">Status</span>
                </div>
                <div className="space-y-1">
                  {ROADMAP_DATA.map((item) => (
                    <RoadmapRow 
                      key={item.id} 
                      item={item} 
                      state={deliverables[item.id]}
                      role={role}
                      onClick={() => {
                        setSelectedItem(item);
                        setIsModalOpen(true);
                        if (deliverables[item.id]?.advisor_remark) {
                          setRemarkInput(deliverables[item.id].advisor_remark!);
                        }
                      }}
                    />
                  ))}
                </div>
              </div>

              <div className="space-y-6">
                <div className="glass-panel p-6 bg-ink text-bg">
                  <div className="flex items-center gap-2 mb-4">
                    <Activity size={16} className="text-accent" />
                    <h3 className="col-header text-bg">Live Activity</h3>
                  </div>
                  <div className="space-y-4 max-h-[400px] overflow-y-auto pr-2 custom-scrollbar">
                    {messages.slice(-5).reverse().map((msg, i) => (
                      <div key={i} className="border-l border-white/10 pl-3 py-1">
                        <p className="text-[10px] opacity-40 font-mono uppercase tracking-tighter">
                          {msg.role === 'advisor' ? 'Advisor' : 'Student'} • {new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </p>
                        <p className="text-[11px] line-clamp-2 opacity-80">{msg.text}</p>
                      </div>
                    ))}
                    {concepts.slice(0, 3).map((concept, i) => (
                      <div key={i} className="border-l border-accent/40 pl-3 py-1">
                        <p className="text-[10px] text-accent font-mono uppercase tracking-tighter">New Concept Logged</p>
                        <p className="text-[11px] font-bold">{concept.title}</p>
                      </div>
                    ))}
                    {Object.entries(deliverables).filter(([_, d]) => (d as DeliverableState).status === 'Approved').slice(-3).map(([id, d], i) => {
                      const item = ROADMAP_DATA.find(r => r.id === id);
                      return (
                        <div key={i} className="border-l border-emerald-500/40 pl-3 py-1">
                          <p className="text-[10px] text-emerald-500 font-mono uppercase tracking-tighter">Milestone Approved</p>
                          <p className="text-[11px]">{item?.deliverable}</p>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="p-6 border border-line/20">
                  <h3 className="col-header mb-4">Project Health</h3>
                  <div className="space-y-4">
                    <div className="flex justify-between items-center">
                      <span className="text-xs opacity-60">Timeline</span>
                      <span className="text-xs font-mono">Week {Math.ceil(progress / 8.33) || 1}/12</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-xs opacity-60">Risks Mitigated</span>
                      <span className="text-xs font-mono">100%</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-xs opacity-60">Documentation</span>
                      <span className={`text-xs font-mono ${projectDoc.grade ? 'text-emerald-500' : 'text-amber-500'}`}>
                        {projectDoc.grade ? 'Graded' : 'Pending'}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          )}

          {activeTab === 'docs' && (
            <motion.div 
              key="docs"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="max-w-5xl mx-auto"
            >
              <div className="flex justify-between items-end mb-8">
                <div>
                  <h2 className="text-3xl font-bold tracking-tight mb-2 uppercase">Project Documentation</h2>
                  <p className="opacity-60">Continuous update and grading of the 5G Open RAN thesis document.</p>
                </div>
                {projectDoc.grade && (
                  <div className="text-right">
                    <span className="col-header">Current Grade</span>
                    <div className="text-4xl font-bold text-accent">{projectDoc.grade}</div>
                  </div>
                )}
              </div>

              <div className="grid md:grid-cols-[1fr_300px] gap-8">
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="col-header">Document Content</span>
                    {role === 'student' && (
                      <span className="text-[10px] opacity-40 uppercase tracking-widest">Auto-saving enabled</span>
                    )}
                  </div>
                  <textarea 
                    value={projectDoc.content}
                    onChange={(e) => role === 'student' && updateDoc(e.target.value)}
                    readOnly={role === 'advisor'}
                    placeholder="Start writing your project documentation here..."
                    className="w-full h-[600px] bg-white border border-line/20 p-8 font-serif text-lg leading-relaxed focus:outline-none focus:border-accent shadow-inner"
                  />
                </div>

                <div className="space-y-6">
                  <div className="glass-panel p-6 bg-ink text-bg">
                    <h3 className="col-header text-bg mb-4">Advisor Assessment</h3>
                    {role === 'advisor' ? (
                      <div className="space-y-4">
                        <div>
                          <label className="text-[10px] uppercase tracking-widest opacity-60 block mb-2">Grade (A-F)</label>
                          <input 
                            type="text" 
                            value={projectDoc.grade}
                            onChange={(e) => gradeDoc(e.target.value, projectDoc.advisor_remark)}
                            className="w-full bg-white/10 border border-white/20 p-2 font-mono text-xl focus:outline-none focus:border-accent"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] uppercase tracking-widest opacity-60 block mb-2">Feedback</label>
                          <textarea 
                            value={projectDoc.advisor_remark}
                            onChange={(e) => gradeDoc(projectDoc.grade, e.target.value)}
                            className="w-full bg-white/10 border border-white/20 p-3 font-serif italic text-sm focus:outline-none focus:border-accent min-h-[150px]"
                          />
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-4">
                        <div>
                          <span className="text-[10px] uppercase tracking-widest opacity-60 block mb-1">Grade</span>
                          <p className="text-2xl font-bold">{projectDoc.grade || 'Not Graded'}</p>
                        </div>
                        <div>
                          <span className="text-[10px] uppercase tracking-widest opacity-60 block mb-1">Advisor Feedback</span>
                          <p className="font-serif italic text-sm opacity-80 leading-relaxed">
                            {projectDoc.advisor_remark || 'No feedback yet.'}
                          </p>
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="p-6 border border-line/20">
                    <h3 className="col-header mb-4">Writing Guidelines</h3>
                    <ul className="space-y-3 text-xs opacity-60 list-disc pl-4">
                      <li>Maintain technical precision in O-RAN terminology.</li>
                      <li>Include ZMQ simulation parameters.</li>
                      <li>Document all KPI measurement methodologies.</li>
                      <li>Reference Open5GS and srsRAN versions.</li>
                    </ul>
                  </div>
                </div>
              </div>
            </motion.div>
          )}

          {activeTab === 'concepts' && (
            <motion.div 
              key="concepts"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="max-w-5xl mx-auto"
            >
              <div className="flex justify-between items-end mb-8">
                <div>
                  <h2 className="text-3xl font-bold tracking-tight mb-2 uppercase">Conceptual Understanding</h2>
                  <p className="opacity-60">Log and update new technical concepts mastered during the project.</p>
                </div>
              </div>

              {role === 'student' && (
                <div className="mb-12 p-8 border border-line/20 bg-white shadow-sm">
                  <h3 className="col-header mb-6">Add New Concept</h3>
                  <div className="grid gap-6">
                    <div className="space-y-2">
                      <label className="text-[10px] uppercase tracking-widest opacity-60">Concept Title</label>
                      <input 
                        id="concept-title"
                        type="text" 
                        placeholder="e.g., O-RAN Service Management and Orchestration (SMO)"
                        className="w-full bg-line/5 border border-line/20 p-3 font-mono text-sm focus:outline-none focus:border-accent"
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-[10px] uppercase tracking-widest opacity-60">Detailed Understanding</label>
                      <textarea 
                        id="concept-desc"
                        placeholder="Describe your understanding of this concept..."
                        className="w-full bg-line/5 border border-line/20 p-3 font-serif italic text-sm focus:outline-none focus:border-accent min-h-[100px]"
                      />
                    </div>
                    <button 
                      onClick={() => {
                        const t = document.getElementById('concept-title') as HTMLInputElement;
                        const d = document.getElementById('concept-desc') as HTMLTextAreaElement;
                        if (t.value && d.value) {
                          addConcept(t.value, d.value);
                          t.value = '';
                          d.value = '';
                        }
                      }}
                      className="bg-ink text-bg py-3 px-8 font-mono text-xs uppercase font-bold tracking-widest hover:bg-accent transition-all self-start"
                    >
                      Log Concept
                    </button>
                  </div>
                </div>
              )}

              <div className="grid gap-6">
                {concepts.map((concept) => (
                  <motion.div 
                    layout
                    key={concept.id}
                    className="p-6 border border-line/10 hover:border-accent transition-colors bg-white/50"
                  >
                    <div className="flex justify-between items-start mb-4">
                      <h3 className="text-xl font-bold tracking-tight">{concept.title}</h3>
                      <span className="text-[9px] font-mono opacity-40">{new Date(concept.updated_at).toLocaleDateString()}</span>
                    </div>
                    <p className="font-serif italic text-sm opacity-70 leading-relaxed">{concept.description}</p>
                  </motion.div>
                ))}
                {concepts.length === 0 && (
                  <div className="text-center py-20 opacity-20">
                    <Network size={48} className="mx-auto mb-4" />
                    <p className="font-mono text-xs uppercase tracking-widest">No concepts logged yet</p>
                  </div>
                )}
              </div>
            </motion.div>
          )}

          {activeTab === 'gallery' && (
            <motion.div 
              key="gallery"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="max-w-7xl mx-auto"
            >
              <div className="flex justify-between items-end mb-8">
                <div>
                  <h2 className="text-3xl font-bold tracking-tight mb-2 uppercase">Project Gallery</h2>
                  <p className="opacity-60">Visual documentation of testbed setup, diagrams, and results.</p>
                </div>
                {role === 'student' && (
                  <>
                    <input 
                      type="file" 
                      ref={galleryFileInputRef} 
                      className="hidden" 
                      accept="image/*"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) handleFileUpload(file, 'gallery');
                      }}
                    />
                    <button 
                      onClick={() => galleryFileInputRef.current?.click()}
                      className="flex items-center gap-2 bg-accent text-bg px-6 py-3 font-mono text-xs uppercase font-bold tracking-widest hover:bg-ink transition-all shadow-lg"
                    >
                      <Plus size={16} />
                      Upload Image
                    </button>
                  </>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                {gallery.map((item) => (
                  <motion.div 
                    layout
                    key={item.id}
                    className="group relative bg-white border border-line/10 overflow-hidden shadow-sm hover:shadow-xl transition-all"
                  >
                    <div className="aspect-video overflow-hidden bg-line/5">
                      <img 
                        src={item.url} 
                        alt={item.caption} 
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
                      />
                    </div>
                    <div className="p-4 border-t border-line/5">
                      <p className="font-serif italic text-sm opacity-80">{item.caption}</p>
                      <div className="mt-2 flex justify-between items-center">
                        <span className="text-[9px] font-mono opacity-40 uppercase">{new Date(item.updated_at).toLocaleDateString()}</span>
                        <button className="opacity-0 group-hover:opacity-100 transition-opacity">
                          <Maximize2 size={14} className="opacity-40 hover:opacity-100" />
                        </button>
                      </div>
                    </div>
                  </motion.div>
                ))}
                {gallery.length === 0 && (
                  <div className="col-span-full text-center py-32 border-2 border-dashed border-line/10">
                    <ImageIcon size={48} className="mx-auto mb-4 opacity-10" />
                    <p className="font-mono text-xs uppercase tracking-widest opacity-40">No gallery items yet</p>
                  </div>
                )}
              </div>
            </motion.div>
          )}

          {activeTab === 'chat' && (
            <motion.div 
              key="chat"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="max-w-4xl mx-auto h-[70vh] flex flex-col border border-line/20 bg-white shadow-2xl"
            >
              <div className="p-6 border-b border-line/10 bg-ink text-bg flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-3 h-3 bg-emerald-500 rounded-full animate-pulse" />
                  <h2 className="font-mono text-sm uppercase tracking-widest font-bold">Secure Advisor Channel</h2>
                </div>
                <span className="text-[10px] opacity-60 font-mono">End-to-End Encrypted</span>
              </div>

              <div className="flex-1 overflow-y-auto p-6 space-y-6 bg-line/5">
                {messages.map((msg) => (
                  <div 
                    key={msg.id}
                    className={`flex flex-col ${msg.role === role ? 'items-end' : 'items-start'}`}
                  >
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-[9px] font-mono uppercase tracking-widest opacity-40">
                        {msg.role === 'advisor' ? 'Dr. Ephrem Teshale' : 'Student Team'}
                      </span>
                      <span className="text-[8px] opacity-20">{new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                    </div>
                    <div className={`max-w-[80%] p-4 rounded-2xl shadow-sm ${
                      msg.role === role 
                        ? 'bg-accent text-bg rounded-tr-none' 
                        : 'bg-white text-ink border border-line/10 rounded-tl-none'
                    }`}>
                      <p className="text-sm leading-relaxed">{msg.text}</p>
                    </div>
                  </div>
                ))}
                <div ref={chatEndRef} />
              </div>

              <div className="p-6 border-t border-line/10 bg-white">
                <form 
                  onSubmit={(e) => {
                    e.preventDefault();
                    sendMessage(chatInput);
                  }}
                  className="flex gap-4"
                >
                  <input 
                    type="text"
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    placeholder="Type your message to the advisor..."
                    className="flex-1 bg-line/5 border border-line/20 px-6 py-3 focus:outline-none focus:border-accent font-serif italic"
                  />
                  <button 
                    type="submit"
                    className="bg-ink text-bg p-3 hover:bg-accent transition-all"
                  >
                    <Send size={20} />
                  </button>
                </form>
              </div>
            </motion.div>
          )}

          {activeTab === 'risks' && (
            <motion.div 
              key="risks"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="max-w-5xl mx-auto grid gap-6"
            >
              <div className="mb-8">
                <h2 className="text-3xl font-bold tracking-tight mb-2">Potential Risk Mitigation Strategies</h2>
                <p className="opacity-60 max-w-2xl">
                  Strategic fallback plans and alternative thesis focuses designed to ensure project continuity 
                  in the event of hardware failure or software compilation issues.
                </p>
              </div>

              <div className="grid gap-6 md:grid-cols-1">
                {RISK_DATA.map((risk, idx) => (
                  <RiskCard key={idx} risk={risk} index={idx} />
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Interaction Modal */}
      <AnimatePresence>
        {isModalOpen && selectedItem && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsModalOpen(false)}
              className="absolute inset-0 bg-ink/80 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative w-full max-w-xl bg-bg border border-line p-8 shadow-2xl"
            >
              <div className="flex justify-between items-start mb-6">
                <div>
                  <span className="col-header">Week {selectedItem.week}</span>
                  <h2 className="text-2xl font-bold tracking-tight uppercase">{selectedItem.deliverable}</h2>
                </div>
                <button onClick={() => setIsModalOpen(false)} className="opacity-40 hover:opacity-100">
                  <X size={24} />
                </button>
              </div>

              <div className="space-y-6">
                <div className="p-4 bg-line/5 border-l-2 border-accent">
                  <p className="data-value leading-relaxed">{selectedItem.actionItem}</p>
                </div>

                {role === 'student' ? (
                  <div className="space-y-4">
                    <div className="flex items-center gap-2 mb-2">
                      <Upload size={16} className="text-accent" />
                      <span className="col-header">Submit Deliverable</span>
                    </div>
                    <input 
                      type="file" 
                      ref={deliverableFileInputRef} 
                      className="hidden" 
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) handleFileUpload(file, 'deliverable', selectedItem.id);
                      }}
                    />
                    <div className="border-2 border-dashed border-line/20 p-8 text-center hover:border-accent transition-colors cursor-pointer group"
                         onClick={() => deliverableFileInputRef.current?.click()}>
                      <Upload size={32} className="mx-auto mb-4 opacity-20 group-hover:opacity-100 group-hover:text-accent transition-all" />
                      <p className="font-mono text-xs uppercase tracking-widest font-bold">Click to upload file</p>
                      <p className="text-[10px] opacity-40 mt-1">PDF, DOCX, or ZIP (Max 10MB)</p>
                    </div>
                    {deliverables[selectedItem.id]?.advisor_remark && (
                      <div className="mt-6 p-4 bg-amber-500/10 border border-amber-500/20">
                        <div className="flex items-center gap-2 mb-2">
                          <MessageSquare size={14} className="text-amber-500" />
                          <span className="col-header text-amber-500">Advisor Feedback</span>
                        </div>
                        <p className="font-serif italic text-sm">"{deliverables[selectedItem.id].advisor_remark}"</p>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="flex items-center gap-2 mb-2">
                      <Eye size={16} className="text-accent" />
                      <span className="col-header">Advisor Review</span>
                    </div>
                    
                    {deliverables[selectedItem.id]?.file_name ? (
                      <div className="p-4 bg-ink text-bg flex justify-between items-center mb-4">
                        <div className="flex items-center gap-3">
                          <FileText size={20} className="text-accent" />
                          <span className="font-mono text-xs">{deliverables[selectedItem.id].file_name}</span>
                        </div>
                        <button className="text-[10px] uppercase tracking-widest font-bold border border-bg/20 px-3 py-1 hover:bg-bg hover:text-ink transition-all">
                          Download
                        </button>
                      </div>
                    ) : (
                      <p className="text-sm opacity-40 italic mb-4">No file submitted yet.</p>
                    )}

                    <div className="space-y-2">
                      <label className="col-header">Advisor Remarks</label>
                      <textarea 
                        value={remarkInput}
                        onChange={(e) => setRemarkInput(e.target.value)}
                        placeholder="Provide feedback or instructions..."
                        className="w-full bg-line/5 border border-line/20 p-4 font-serif italic text-sm focus:outline-none focus:border-accent min-h-[100px]"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-4 pt-4">
                      <button 
                        onClick={() => reviewDeliverable(selectedItem.id, 'Needs Revision', remarkInput)}
                        className="flex items-center justify-center gap-2 py-3 border border-line/20 hover:bg-rose-500 hover:text-white hover:border-rose-500 transition-all group"
                      >
                        <X size={16} />
                        <span className="font-mono text-xs uppercase font-bold tracking-widest">Needs Revision</span>
                      </button>
                      <button 
                        onClick={() => reviewDeliverable(selectedItem.id, 'Approved', remarkInput)}
                        className="flex items-center justify-center gap-2 py-3 bg-ink text-bg hover:bg-emerald-500 transition-all group"
                      >
                        <Check size={16} />
                        <span className="font-mono text-xs uppercase font-bold tracking-widest">Approve</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Footer */}
      <footer className="border-t border-line p-6 flex flex-col md:flex-row justify-between items-center gap-4">
        <div className="flex items-center gap-4">
          <Terminal size={14} className="opacity-40" />
          <span className="font-mono text-[10px] uppercase tracking-widest opacity-40">
            © 2026 5G Open RAN Campus Scale-Testbed
          </span>
        </div>
        <div className="flex gap-8">
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-emerald-500" />
            <span className="font-mono text-[10px] uppercase tracking-widest opacity-60">System Ready</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-blue-500" />
            <span className="font-mono text-[10px] uppercase tracking-widest opacity-60">ZMQ Simulated</span>
          </div>
        </div>
      </footer>
    </div>
  );
}

function RoadmapRow({ 
  item, 
  state, 
  role, 
  onClick 
}: { 
  item: RoadmapItem, 
  state?: DeliverableState, 
  role: 'student' | 'advisor',
  onClick: () => void,
  key?: string
}) {
  const status = state?.status || 'Pending';
  
  const statusConfig = {
    Pending: { color: 'text-line/40', icon: Clock, bg: 'bg-line/5' },
    Submitted: { color: 'text-blue-500', icon: Upload, bg: 'bg-blue-500/10' },
    Reviewed: { color: 'text-amber-500', icon: Eye, bg: 'bg-amber-500/10' },
    Approved: { color: 'text-emerald-500', icon: CheckCircle2, bg: 'bg-emerald-500/10' },
    'Needs Revision': { color: 'text-rose-500', icon: AlertTriangle, bg: 'bg-rose-500/10' },
  };

  const config = statusConfig[status];

  return (
    <div 
      onClick={onClick}
      className={`data-row grid grid-cols-1 md:grid-cols-[80px_1fr_1fr_1fr_120px] p-4 gap-4 cursor-pointer group ${status === 'Approved' ? 'opacity-60' : ''}`}
    >
      <div className="flex md:block items-center justify-between">
        <span className="data-value text-lg font-bold">{item.week}</span>
        <div className="md:hidden">
          <config.icon size={18} className={config.color} />
        </div>
      </div>

      <div className="space-y-2">
        <div className="flex items-center gap-2">
          <span className={`font-mono text-[9px] uppercase tracking-tighter px-1.5 py-0.5 border border-current ${CATEGORY_COLORS[item.category]}`}>
            {item.category}
          </span>
        </div>
        <p className="data-value leading-relaxed group-hover:text-bg transition-colors">
          {item.actionItem}
        </p>
      </div>

      <div className="space-y-1">
        <span className="col-header md:hidden">Deliverable</span>
        <div className="flex items-start gap-2">
          <FileText size={14} className="mt-1 opacity-40 group-hover:opacity-100" />
          <p className="data-value font-medium group-hover:text-bg transition-colors">
            {item.deliverable}
          </p>
        </div>
      </div>

      <div className="space-y-1">
        <span className="col-header md:hidden">Advisor Remark</span>
        <p className="font-serif italic text-sm opacity-70 group-hover:opacity-100 group-hover:text-bg transition-colors line-clamp-2">
          {state?.advisor_remark ? `"${state.advisor_remark}"` : `"${item.advisorRemark}"`}
        </p>
      </div>

      <div className="hidden md:flex flex-col items-end justify-center gap-1">
        <div className={`flex items-center gap-2 px-3 py-1 rounded-full ${config.bg} ${config.color} group-hover:bg-bg group-hover:text-ink transition-all`}>
          <config.icon size={12} />
          <span className="font-mono text-[10px] uppercase font-bold tracking-widest">{status}</span>
        </div>
        {state?.updated_at && (
          <span className="text-[9px] opacity-30 font-mono">
            {new Date(state.updated_at).toLocaleDateString()}
          </span>
        )}
      </div>
    </div>
  );
}

function RiskCard({ risk, index }: { risk: any, index: number, key?: number }) {
  return (
    <motion.div 
      initial={{ opacity: 0, x: -20 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ delay: index * 0.1 }}
      className="border border-line/20 p-6 hover:border-accent transition-colors group"
    >
      <div className="flex flex-col md:flex-row gap-8">
        <div className="md:w-1/3">
          <div className="flex items-center gap-2 mb-4">
            <AlertTriangle size={20} className="text-accent" />
            <span className="col-header">Risk Scenario</span>
          </div>
          <h3 className="text-xl font-bold tracking-tight leading-tight">
            {risk.scenario}
          </h3>
        </div>

        <div className="md:w-1/3 space-y-4">
          <div className="flex items-center gap-2">
            <Clock size={16} className="opacity-40" />
            <span className="col-header">Fallback Strategy</span>
          </div>
          <p className="data-value leading-relaxed">
            {risk.fallback}
          </p>
        </div>

        <div className="md:w-1/3 space-y-4 bg-ink/5 p-4 border-l-2 border-accent">
          <div className="flex items-center gap-2">
            <ChevronRight size={16} className="text-accent" />
            <span className="col-header">Thesis Pivot</span>
          </div>
          <p className="font-serif italic text-lg leading-tight">
            "{risk.pivot}"
          </p>
        </div>
      </div>
    </motion.div>
  );
}
