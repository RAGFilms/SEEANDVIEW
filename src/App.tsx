import { useState, useRef, useEffect } from 'react';
import logoUrl from './assets/logo.svg';
import { Scene, SceneRef } from './components/Scene';
import { Model, DisplayMode } from './components/Model';
import { Button } from './components/ui/button';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from './components/ui/tooltip';
import { 
  Box, 
  Settings2, 
  Maximize2, 
  Grid3X3,
  BoxSelect,
  ChevronRight,
  FolderOpen,
  Database,
  Play,
  Pause,
  Film
} from 'lucide-react';

type ModelExtension = 'glb' | 'gltf' | 'fbx' | 'obj' | 'usdz' | 'stl';

export default function App() {
  const [modelUrl, setModelUrl] = useState<string | null>(null);
  const [modelExtension, setModelExtension] = useState<ModelExtension>('glb');
  const [displayMode, setDisplayMode] = useState<DisplayMode>('realistic');
  const [showGrid, setShowGrid] = useState(true);
  const [activeAnimation, setActiveAnimation] = useState<string>('');
  const [isPlaying, setIsPlaying] = useState(true);
  
  const [metadata, setMetadata] = useState<any>(null);
  const [fileName, setFileName] = useState<string>('');
  
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const sceneRef = useRef<SceneRef>(null);

  // Handle files opened via Electron file association (double-click in Explorer)
  useEffect(() => {
    const api = (window as any).electronAPI;
    if (!api?.onFileOpen) return;
    api.onFileOpen(async (filePath: string) => {
      try {
        const { data, fileName } = await api.readFile(filePath);
        const file = new File([data], fileName);
        processFile(file);
      } catch (err) {
        console.error('Electron file open failed:', err);
      }
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const processFile = (file: File) => {
    const extension = file.name.split('.').pop()?.toLowerCase() as ModelExtension;
    setFileName(file.name);
    
    if (['glb', 'gltf', 'fbx', 'obj', 'usdz', 'stl'].includes(extension)) {
      clearModel();
      const url = URL.createObjectURL(file);
      setModelUrl(url);
      setModelExtension(extension);
    } else {
      alert("Unsupported file format. Please use .glb, .gltf, .fbx, .obj, .usdz, or .stl");
    }
  };

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      processFile(file);
    }
  };

  const handleDrop = (event: React.DragEvent) => {
    event.preventDefault();
    const file = event.dataTransfer.files?.[0];
     if (file) {
      processFile(file);
    }
  };

  const clearModel = () => {
    if (modelUrl) {
      URL.revokeObjectURL(modelUrl);
      setModelUrl(null);
    }
    setMetadata(null);
    setActiveAnimation('');
    setIsPlaying(true);
  };

  return (
    <TooltipProvider>
      <div className="h-screen w-full bg-black text-white flex overflow-hidden font-sans">
        
        <input 
          type="file" 
          ref={fileInputRef} 
          onChange={handleFileUpload} 
          accept=".glb,.gltf,.fbx,.obj,.usdz,.stl" 
          className="hidden" 
        />

        {/* Main Viewer Area */}
        <div 
          className="flex-1 relative flex flex-col min-w-0"
          onDragOver={(e) => e.preventDefault()}
          onDrop={handleDrop}
        >
          {/* Header Bar */}
          <header className="h-14 flex items-center justify-between px-6 z-[100] bg-black/80 backdrop-blur-md border-b border-white/5 shrink-0">
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-3">
                <img src={logoUrl} alt="SEE AND VIEW" className="w-8 h-8" />
                <span className="font-extrabold text-sm tracking-tighter uppercase italic">SEE AND VIEW</span>
              </div>
            </div>
            
            <div className="flex items-center gap-3">
              <Button 
                variant="outline" 
                size="sm" 
                className="bg-white/5 border-white/10 hover:bg-white/10 hover:border-green-500/50 text-[10px] uppercase font-bold tracking-widest h-8 px-4 transition-all"
                onClick={() => fileInputRef.current?.click()}
              >
                <FolderOpen size={14} className="mr-2" />
                Open File
              </Button>
              <div className="h-6 w-[1px] bg-white/10 mx-1" />
              <Button 
                variant="ghost" 
                size="icon" 
                className="h-9 w-9 hover:bg-white/10 relative z-[110]" 
                onClick={() => setSidebarOpen(!sidebarOpen)}
              >
                <Settings2 size={18} className={sidebarOpen ? "text-green-500" : "text-white/40"} />
              </Button>
            </div>
          </header>

          {/* Canvas or Drop Zone */}
          <div className="flex-1 relative bg-[#050505] overflow-hidden">
            {modelUrl ? (
              <Scene 
                ref={sceneRef} 
                showGrid={showGrid} 
              >
                <Model 
                  key={modelUrl} 
                  url={modelUrl} 
                  extension={modelExtension as any} 
                  displayMode={displayMode} 
                  onLoad={setMetadata}
                  activeAnimation={activeAnimation}
                  isPlaying={isPlaying}
                />
              </Scene>
            ) : (
              <div className="absolute inset-0 flex flex-col items-center justify-center p-8">
                  <div className="max-w-xl w-full text-center space-y-8">
                  <div className="relative group">
                    <div className="absolute -inset-1 bg-gradient-to-r from-red-600 to-green-600 rounded-3xl blur opacity-10"></div>
                    <div className="relative w-24 h-24 glass-panel rounded-3xl flex items-center justify-center mx-auto shadow-2xl">
                       <Box className="text-white/40" size={40} strokeWidth={1} />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-center gap-4">
                      <img src={logoUrl} alt="SEE AND VIEW" className="w-16 h-16" />
                      <h1 className="text-4xl font-black italic tracking-tighter uppercase">SEE AND VIEW</h1>
                    </div>
                  </div>
                  
                  <div 
                    onClick={() => fileInputRef.current?.click()}
                    className="group cursor-pointer p-8 glass-panel rounded-2xl border-white/5 hover:border-green-500/30 hover:bg-green-500/5 transition-all duration-300"
                  >
                    <div className="flex flex-col items-center gap-4">
                       <div className="flex flex-wrap justify-center gap-2">
                         {['GLB', 'GLTF', 'FBX', 'OBJ', 'STL'].map(ext => (
                           <div key={ext} className="px-2 py-1 bg-white/5 rounded text-[8px] font-mono text-white/30 border border-white/10">{ext}</div>
                         ))}
                       </div>
                       <Button size="sm" className="bg-white text-black hover:bg-green-500 hover:text-black rounded-full px-8 font-bold uppercase tracking-tight text-xs">
                         Select 3D Asset
                       </Button>
                    </div>
                  </div>
                  </div>
              </div>
            )}
          </div>

          {/* Floating Controls */}
          {modelUrl && (
            <div className="absolute bottom-8 left-1/2 -translate-x-1/2 glass-panel rounded-full p-1.5 border-white/10 z-50 flex items-center gap-1 shadow-2xl">
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button 
                    variant="ghost"
                    size="icon" 
                    className={`rounded-full h-10 w-10 transition-all ${showGrid ? "bg-green-600 text-white" : "text-white/40"}`}
                    onClick={() => setShowGrid(!showGrid)}
                  >
                    <Grid3X3 size={18} />
                  </Button>
                </TooltipTrigger>
                <TooltipContent side="top">Toggle Grid</TooltipContent>
              </Tooltip>

              <Tooltip>
                <TooltipTrigger asChild>
                  <Button variant="ghost" size="icon" className="rounded-full h-10 w-10 text-white/40" onClick={() => sceneRef.current?.resetCamera()}>
                    <Maximize2 size={18} />
                  </Button>
                </TooltipTrigger>
                <TooltipContent side="top">Reset View</TooltipContent>
              </Tooltip>

              <Tooltip>
                <TooltipTrigger asChild>
                  <Button variant="ghost" size="icon" className="rounded-full h-10 w-10 text-white/40 hover:text-red-500" onClick={clearModel}>
                    <FolderOpen size={18} />
                  </Button>
                </TooltipTrigger>
                <TooltipContent side="top">Close Asset</TooltipContent>
              </Tooltip>
            </div>
          )}
        </div>

        {/* Info Sidebar */}
        {sidebarOpen && (
          <div className="h-full glass-panel border-l border-white/10 flex flex-col z-50 w-80 shadow-2xl">
            <div className="p-4 flex items-center justify-between border-b border-white/5">
              <h2 className="font-bold text-[10px] uppercase tracking-widest text-white/50">Properties</h2>
              <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => setSidebarOpen(false)}>
                <ChevronRight size={16} />
              </Button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-6">
              {/* Display Modes */}
              <div className="space-y-3">
                <label className="text-[9px] font-bold uppercase tracking-widest text-white/25">Rendering</label>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { id: 'realistic', label: 'Material', icon: <div className="w-1.5 h-1.5 rounded-full bg-green-500" /> },
                    { id: 'shaded', label: 'Normals', icon: <div className="w-1.5 h-1.5 rounded-full bg-white/20" /> },
                    { id: 'wireframe', label: 'Wireframe', icon: <Grid3X3 size={12} /> },
                    { id: 'boundingBox', label: 'Bounds', icon: <BoxSelect size={12} /> }
                  ].map((mode) => (
                    <Button 
                      key={mode.id}
                      variant="ghost" 
                      className={`justify-start gap-2 h-10 px-3 text-[9px] font-bold uppercase border transition-all ${displayMode === mode.id ? "bg-white/10 border-white/20 text-white" : "border-white/5 text-white/40"}`}
                      onClick={() => setDisplayMode(mode.id as DisplayMode)}
                    >
                      {mode.icon}
                      {mode.label}
                    </Button>
                  ))}
                </div>
              </div>

              {/* Asset Info */}
              <div className="space-y-3">
                <label className="text-[9px] font-bold uppercase tracking-widest text-white/25">Asset Data</label>
                {metadata ? (
                  <div className="space-y-1">
                    <div className="flex justify-between p-3 bg-white/5 rounded-lg border border-white/5">
                      <span className="text-[9px] text-white/30 uppercase">Polygons</span>
                      <span className="text-[10px] font-mono font-bold text-green-500">{metadata.triangles?.toLocaleString()}</span>
                    </div>
                    <div className="flex justify-between p-3 bg-white/5 rounded-lg border border-white/5">
                      <span className="text-[9px] text-white/30 uppercase">Objects</span>
                      <span className="text-[10px] font-mono font-bold">{metadata.objects}</span>
                    </div>
                  </div>
                ) : (
                  <div className="p-8 border border-dashed border-white/5 rounded-xl text-center">
                    <Database size={20} className="mx-auto mb-2 opacity-10" />
                    <p className="text-[8px] uppercase tracking-widest text-white/20">No data</p>
                  </div>
                )}
              </div>

              {/* Animations */}
              <div className="space-y-3">
                <label className="text-[9px] font-bold uppercase tracking-widest text-white/25">Animations</label>
                {metadata?.animations?.length > 0 ? (
                  <div className="space-y-2">
                    <div className="flex gap-2">
                      <Button 
                        variant="outline" 
                        size="sm" 
                        className="flex-1 bg-white/5 border-white/10 hover:bg-white/10 text-[9px] font-bold uppercase"
                        onClick={() => setIsPlaying(!isPlaying)}
                      >
                        {isPlaying ? <Pause size={12} className="mr-2" /> : <Play size={12} className="mr-2" />}
                        {isPlaying ? "Pause" : "Play"}
                      </Button>
                    </div>
                    
                    <div className="space-y-1 max-h-48 overflow-y-auto pr-1 custom-scrollbar">
                      {metadata.animations.map((name: string) => (
                        <button
                          key={name}
                          onClick={() => setActiveAnimation(name)}
                          className={`w-full text-left px-3 py-2 rounded-lg text-[9px] font-mono transition-all border ${
                            (activeAnimation === name || (!activeAnimation && metadata.animations[0] === name))
                              ? "bg-green-500/10 border-green-500/30 text-green-500"
                              : "bg-white/5 border-transparent text-white/40 hover:bg-white/10"
                          }`}
                        >
                          <div className="truncate">{name || "Untitled Animation"}</div>
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="p-8 border border-dashed border-white/5 rounded-xl text-center">
                    <Film size={20} className="mx-auto mb-2 opacity-10" />
                    <p className="text-[8px] uppercase tracking-widest text-white/20">Static Asset</p>
                  </div>
                )}
              </div>
            </div>

            <div className="p-4 border-t border-white/5 bg-white/2 text-center">
               <p className="text-[8px] text-white/10 font-bold uppercase tracking-[0.3em]">SEE AND VIEW v1.0</p>
            </div>
          </div>
        )}
      </div>
    </TooltipProvider>
  );
}

