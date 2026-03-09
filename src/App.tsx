import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Upload, Camera, Loader2, CheckCircle, AlertTriangle, ArrowRight, ArrowLeft,
  FileText, Hammer, Image as ImageIcon, Box, Layers, Cpu, Menu, X, History, Trash2, Calendar
} from 'lucide-react';
import { identifyMaterials, generateMaterialPassport, checkFeasibility, generateVisualization, type MaterialItem, type MaterialPassportItem, type FeasibilityResult } from './services/gemini';
import { ghConnector } from './services/ghConnector';
import { fetchHistory, saveHistory, clearHistory, type HistoryItem } from './services/history';
import { cn } from './lib/utils';
import { ThreeViewer } from './components/ThreeViewer';

// --- Theme Constants ---
const THEME = {
  bg: "bg-white",
  text: "text-slate-900",
  textSec: "text-slate-500",
  accent: "bg-teal-600 hover:bg-teal-700 text-white",
  accentText: "text-teal-600",
  border: "border-slate-200",
  surface: "bg-slate-50",
  surfaceHover: "hover:bg-slate-100",
};

// --- Components ---

const Sidebar = ({ currentStep, setStep, isMobileOpen, setIsMobileOpen }: { 
  currentStep: number, 
  setStep: (s: number) => void,
  isMobileOpen: boolean,
  setIsMobileOpen: (o: boolean) => void
}) => {
  const steps = [
    { id: 1, label: "Scan & Audit", icon: Camera },
    { id: 2, label: "Material Review", icon: Layers },
    { id: 3, label: "Passport", icon: FileText },
    { id: 4, label: "Feasibility", icon: Box },
    { id: 5, label: "Visualization", icon: ImageIcon },
    { id: 6, label: "Design History", icon: History },
  ];

  return (
    <>
      {/* Mobile Overlay */}
      {isMobileOpen && (
        <div 
          className="fixed inset-0 bg-black/20 z-40 md:hidden"
          onClick={() => setIsMobileOpen(false)}
        />
      )}

      {/* Sidebar Container */}
      <aside className={cn(
        "fixed md:static inset-y-0 left-0 z-50 w-64 bg-slate-50 border-r border-slate-200 transform transition-transform duration-300 ease-in-out md:translate-x-0 flex flex-col",
        isMobileOpen ? "translate-x-0" : "-translate-x-full"
      )}>
        <div className="h-16 flex items-center px-6 border-b border-slate-200">
          <div className="w-8 h-8 bg-teal-600 rounded flex items-center justify-center mr-3 shrink-0">
            <Hammer className="text-white w-5 h-5" />
          </div>
          <span className="font-sans font-bold text-slate-900 tracking-tight text-lg whitespace-nowrap">Scrap Manager</span>
        </div>

        <nav className="flex-1 py-6 px-4 space-y-1 overflow-y-auto">
          {steps.map((step) => {
            const isActive = Math.floor(currentStep) === step.id || (step.id === 1 && currentStep === 1.5);
            const isCompleted = currentStep > step.id && step.id !== 1 && step.id !== 6; 

            return (
              <button
                key={step.id}
                onClick={() => {
                  // Allow jumping to History (6) or Scan (1) anytime, others constrained
                  if (step.id === 6 || step.id === 1 || currentStep > step.id) {
                    setStep(step.id);
                  }
                  setIsMobileOpen(false);
                }}
                disabled={step.id !== 6 && step.id !== 1 && currentStep < step.id}
                className={cn(
                  "w-full flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-colors",
                  isActive 
                    ? "bg-teal-50 text-teal-700" 
                    : "text-slate-600 hover:bg-slate-100 disabled:opacity-50 disabled:cursor-not-allowed"
                )}
              >
                <step.icon className={cn("w-5 h-5 shrink-0", isActive ? "text-teal-600" : "text-slate-400")} />
                <span className="truncate">{step.label}</span>
                {isCompleted && <CheckCircle className="w-4 h-4 ml-auto text-emerald-500 shrink-0" />}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200">
          <div className="text-xs text-slate-400 font-mono">
            v1.2.0-beta
            <br />
            Circular Intelligence
          </div>
        </div>
      </aside>
    </>
  );
};

const NavigationButtons = ({ 
  onBack, 
  onNext, 
  nextLabel = "Next Step", 
  isNextDisabled = false,
  isLoading = false
}: { 
  onBack?: () => void, 
  onNext?: () => void, 
  nextLabel?: string,
  isNextDisabled?: boolean,
  isLoading?: boolean
}) => (
  <div className="flex justify-between mt-8 pt-6 border-t border-slate-100">
    {onBack ? (
      <button 
        onClick={onBack}
        className="flex items-center gap-2 px-6 py-3 rounded-lg text-slate-600 hover:bg-slate-100 font-medium transition-colors"
      >
        <ArrowLeft className="w-4 h-4" />
        Back
      </button>
    ) : <div />} {/* Spacer */}

    {onNext && (
      <button 
        onClick={onNext}
        disabled={isNextDisabled || isLoading}
        className={cn(
          "flex items-center gap-2 px-6 py-3 rounded-lg font-medium transition-all shadow-sm",
          THEME.accent,
          "disabled:opacity-50 disabled:cursor-not-allowed disabled:shadow-none"
        )}
      >
        {isLoading && <Loader2 className="w-4 h-4 animate-spin" />}
        {nextLabel}
        {!isLoading && <ArrowRight className="w-4 h-4" />}
      </button>
    )}
  </div>
);

const GHToggle = ({ enabled, setEnabled }: { enabled: boolean, setEnabled: (v: boolean) => void }) => (
  <div className="flex items-center gap-3 bg-slate-100 px-4 py-2 rounded-full border border-slate-200">
    <Cpu className={cn("w-4 h-4", enabled ? "text-teal-600" : "text-slate-400")} />
    <span className="text-xs font-medium text-slate-600 hidden sm:inline">GH Real-time Engine</span>
    <span className="text-xs font-medium text-slate-600 sm:hidden">GH Engine</span>
    <button 
      onClick={() => setEnabled(!enabled)}
      className={cn(
        "w-10 h-5 rounded-full relative transition-colors duration-300 focus:outline-none",
        enabled ? "bg-teal-600" : "bg-slate-300"
      )}
    >
      <div className={cn(
        "w-3 h-3 bg-white rounded-full absolute top-1 transition-transform duration-300 shadow-sm",
        enabled ? "left-6" : "left-1"
      )} />
    </button>
  </div>
);

// --- Phase 1: Hero & Scan ---
// ... (HeroSection and Phase1Scan remain mostly same, just ensuring imports are correct) ...
const HeroSection = () => (
  <div className="mb-12 text-center md:text-left">
    <h1 className="text-4xl md:text-5xl font-bold text-slate-900 tracking-tight mb-4">
      RE-ARCH: Circular Material Intelligence
    </h1>
    <p className="text-lg text-slate-500 max-w-3xl leading-relaxed">
      Utilizing AI and computational design to transform construction waste into sustainable furniture or usable spaces. 
      From visual audits to structural generation, giving each piece of material a second lease on life.
    </p>
  </div>
);

const Phase1Scan = ({ onScanComplete }: { onScanComplete: (materials: MaterialItem[], image: string) => void }) => {
  const [isScanning, setIsScanning] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsScanning(true);
    try {
      const reader = new FileReader();
      reader.onloadend = async () => {
        const base64String = reader.result as string;
        const base64Data = base64String.split(',')[1];
        const materials = await identifyMaterials(base64Data);
        onScanComplete(materials, base64String);
        setIsScanning(false);
      };
      reader.readAsDataURL(file);
    } catch (error) {
      console.error(error);
      setIsScanning(false);
      alert("Failed to identify materials. Please try again.");
    }
  };

  return (
    <div className="max-w-4xl mx-auto">
      <HeroSection />
      
      <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center shadow-sm hover:shadow-md transition-shadow">
        <div className="mb-6 flex justify-center">
          <div className="w-24 h-24 bg-slate-50 rounded-full flex items-center justify-center border border-slate-100">
            <Camera className="w-10 h-10 text-slate-400" />
          </div>
        </div>
        <h2 className="text-2xl font-bold text-slate-900 mb-2">Material Scanning</h2>
        <p className="text-slate-500 mb-8">Upload a photo of your construction waste to begin the visual audit.</p>
        
        <input 
          type="file" 
          ref={fileInputRef} 
          className="hidden" 
          accept="image/*" 
          onChange={handleFileChange} 
        />
        
        <button 
          onClick={() => fileInputRef.current?.click()}
          disabled={isScanning}
          className={cn(
            "font-bold py-4 px-10 rounded-xl transition-all w-full sm:w-auto flex items-center justify-center gap-3 mx-auto shadow-lg shadow-teal-900/10",
            THEME.accent,
            "disabled:opacity-70 disabled:cursor-not-allowed"
          )}
        >
          {isScanning ? (
            <>
              <Loader2 className="w-5 h-5 animate-spin" />
              Analyzing Structure...
            </>
          ) : (
            <>
              <Upload className="w-5 h-5" />
              Upload Site Photo
            </>
          )}
        </button>
      </div>
    </div>
  );
};

// --- Phase 2: Review ---
// ... (Phase2Review remains same) ...
const Phase2Review = ({ materials, image, onNext, onBack }: { 
  materials: MaterialItem[], 
  image: string, 
  onNext: () => void,
  onBack: () => void
}) => {
  return (
    <div className="max-w-5xl mx-auto">
      <h2 className="text-2xl font-bold text-slate-900 mb-6 flex items-center gap-3">
        <div className="w-8 h-8 rounded-full bg-teal-100 flex items-center justify-center text-teal-700 text-sm font-bold">2</div>
        Material Audit Review
      </h2>
      
      <div className="grid lg:grid-cols-3 gap-8">
        <div className="lg:col-span-1">
          <div className="bg-slate-50 p-4 rounded-xl border border-slate-200">
            <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3">Source Image</h3>
            <img src={image} alt="Scanned Waste" className="rounded-lg w-full object-cover shadow-sm" />
          </div>
        </div>
        
        <div className="lg:col-span-2">
          <div className="grid gap-4 sm:grid-cols-2">
            {materials.map((mat) => (
              <div key={mat.id} className="bg-white border border-slate-200 p-5 rounded-xl flex flex-col justify-between hover:border-teal-200 transition-colors shadow-sm">
                <div>
                  <div className="flex justify-between items-start mb-2">
                    <span className="text-xs font-bold text-teal-600 bg-teal-50 px-2 py-1 rounded uppercase tracking-wide">
                      {mat.category}
                    </span>
                    <span className="text-xs font-mono text-slate-400">{mat.id}</span>
                  </div>
                  <div className="font-bold text-slate-900 text-lg">{mat.name}</div>
                </div>
                <div className="text-sm text-slate-500 mt-3 pt-3 border-t border-slate-100 flex items-center gap-2">
                  <Box className="w-4 h-4" />
                  {mat.quantityEstimate}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <NavigationButtons onBack={onBack} onNext={onNext} nextLabel="Generate Passport" />
    </div>
  );
};

// --- Phase 3: Passport ---
// ... (Phase3Passport remains same) ...
const Phase3Passport = ({ materials, onNext, onBack }: { 
  materials: MaterialItem[], 
  onNext: (passport: MaterialPassportItem[]) => void,
  onBack: () => void
}) => {
  const [passportData, setPassportData] = useState<MaterialPassportItem[] | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const hasFetched = useRef(false);

  useEffect(() => {
    if (hasFetched.current) return;
    
    const generate = async () => {
      setIsLoading(true);
      try {
        const data = await generateMaterialPassport(materials);
        await ghConnector.analyzeStructure(data); 
        setPassportData(data);
        hasFetched.current = true;
      } catch (err) {
        console.error(err);
        alert("Failed to generate passport.");
      } finally {
        setIsLoading(false);
      }
    };
    generate();
  }, [materials]);

  if (isLoading || !passportData) {
    return (
      <div className="flex flex-col items-center justify-center py-32">
        <Loader2 className="w-12 h-12 text-teal-600 animate-spin mb-6" />
        <h3 className="text-xl font-bold text-slate-900">Generating Material Passport...</h3>
        <p className="text-slate-500 mt-2">Evaluating structural integrity and quality via AI & GH.</p>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto">
      <h2 className="text-2xl font-bold text-slate-900 mb-6 flex items-center gap-3">
        <div className="w-8 h-8 rounded-full bg-teal-100 flex items-center justify-center text-teal-700 text-sm font-bold">3</div>
        Material Passport
      </h2>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm mb-8">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200">
                <th className="p-4 text-xs font-bold text-slate-500 uppercase tracking-wider">ID</th>
                <th className="p-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Material</th>
                <th className="p-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Strength</th>
                <th className="p-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Quality</th>
                <th className="p-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Suggested Use</th>
                <th className="p-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Durability</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {passportData.map((item) => (
                <tr key={item.id} className="hover:bg-slate-50 transition-colors">
                  <td className="p-4 font-mono text-sm text-slate-400">{item.id}</td>
                  <td className="p-4 font-medium text-slate-900">{item.name}</td>
                  <td className="p-4">
                    <span className={cn(
                      "px-2 py-1 rounded text-xs font-bold uppercase",
                      item.strengthGrade === 'High' ? "bg-emerald-100 text-emerald-700" :
                      item.strengthGrade === 'Medium' ? "bg-amber-100 text-amber-700" :
                      "bg-rose-100 text-rose-700"
                    )}>
                      {item.strengthGrade}
                    </span>
                  </td>
                  <td className="p-4">
                    <div className="flex items-center gap-3">
                      <div className="w-24 h-1.5 bg-slate-200 rounded-full overflow-hidden">
                        <div className="h-full bg-teal-500" style={{ width: `${item.qualityScore}%` }} />
                      </div>
                      <span className="font-mono text-sm text-slate-600">{item.qualityScore}</span>
                    </div>
                  </td>
                  <td className="p-4 text-sm text-slate-600">{item.suggestedUse}</td>
                  <td className="p-4 text-sm text-slate-500">{item.durability}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <NavigationButtons onBack={onBack} onNext={() => onNext(passportData)} nextLabel="Define Product" />
    </div>
  );
};

// --- Phase 4: Feasibility ---
// ... (Phase4Feasibility remains same) ...
const Phase4Feasibility = ({ passport, onNext, onBack }: { 
  passport: MaterialPassportItem[], 
  onNext: (product: string, result: FeasibilityResult) => void,
  onBack: () => void
}) => {
  const [productInput, setProductInput] = useState("");
  const [isChecking, setIsChecking] = useState(false);
  const [result, setResult] = useState<FeasibilityResult | null>(null);

  const handleCheck = async () => {
    if (!productInput.trim()) return;
    setIsChecking(true);
    try {
      const res = await checkFeasibility(productInput, passport);
      setResult(res);
    } catch (err) {
      console.error(err);
      alert("Error checking feasibility.");
    } finally {
      setIsChecking(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto">
      <h2 className="text-2xl font-bold text-slate-900 mb-6 flex items-center gap-3">
        <div className="w-8 h-8 rounded-full bg-teal-100 flex items-center justify-center text-teal-700 text-sm font-bold">4</div>
        Product Definition & Feasibility
      </h2>
      
      {!result ? (
        <div className="bg-white border border-slate-200 p-8 rounded-2xl shadow-sm">
          <label className="block text-sm font-bold text-slate-500 mb-3 uppercase tracking-wide">Target Product</label>
          <div className="flex gap-4">
            <input 
              type="text" 
              value={productInput}
              onChange={(e) => setProductInput(e.target.value)}
              placeholder="e.g., Dog house, Bench, Garden Pavilion"
              className="flex-1 bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-slate-900 focus:outline-none focus:border-teal-500 focus:ring-1 focus:ring-teal-500 transition-all"
              onKeyDown={(e) => e.key === 'Enter' && handleCheck()}
            />
            <button 
              onClick={handleCheck}
              disabled={isChecking || !productInput.trim()}
              className={cn(
                "font-bold px-8 rounded-xl transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2",
                THEME.accent
              )}
            >
              {isChecking ? <Loader2 className="animate-spin" /> : "Check"}
            </button>
          </div>
          <p className="text-sm text-slate-400 mt-4">
            The system will analyze volume and strength requirements against your material passport.
          </p>
          
          <div className="mt-8 pt-6 border-t border-slate-100">
             <NavigationButtons onBack={onBack} />
          </div>
        </div>
      ) : (
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-white border border-slate-200 p-8 rounded-2xl shadow-lg shadow-slate-200/50"
        >
          <div className="flex items-start gap-5 mb-8">
            <div className="w-14 h-14 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0 shadow-sm">
              {result.isSufficient ? <CheckCircle className="w-7 h-7" /> : <AlertTriangle className="w-7 h-7 text-rose-600" />}
            </div>
            <div>
              <h3 className="text-xl font-bold text-slate-900">
                {result.isSufficient ? "Feasibility Confirmed" : "Insufficient Materials"}
              </h3>
              <p className="text-slate-600 mt-2 leading-relaxed">
                {result.analysis}
              </p>
            </div>
          </div>

          {!result.isSufficient && result.alternativeSuggestion && (
            <div className="bg-amber-50 border border-amber-100 p-5 rounded-xl mb-8">
              <div className="text-xs font-bold text-amber-600 uppercase mb-1 tracking-wide">Downcycled Alternative</div>
              <div className="text-lg font-medium text-slate-900">
                Try building a: <span className="text-amber-700 font-bold">{result.alternativeSuggestion}</span>
              </div>
            </div>
          )}

          <div className="flex justify-end gap-4 pt-6 border-t border-slate-100">
            <button 
              onClick={() => setResult(null)}
              className="text-slate-500 hover:text-slate-900 font-medium px-4 py-2 transition-colors"
            >
              Try Another Product
            </button>
            <button 
              onClick={() => onNext(result.isSufficient ? productInput : result.alternativeSuggestion || productInput, result)}
              className={cn(
                "font-bold py-3 px-8 rounded-xl transition-all flex items-center gap-2 shadow-md hover:shadow-lg",
                THEME.accent
              )}
            >
              Generate Rendering
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </motion.div>
      )}
    </div>
  );
};

// --- Phase 5: Visualization ---

const Phase5Visualization = ({ product, passport, onBack, onBackToPassport, isDowngraded = false, existingData }: { 
  product: string, 
  passport: MaterialPassportItem[],
  onBack: () => void,
  onBackToPassport: () => void,
  isDowngraded?: boolean,
  existingData?: { imageUrl: string, ghData: any }
}) => {
  const [imageUrl, setImageUrl] = useState<string | null>(existingData?.imageUrl || null);
  const [ghData, setGhData] = useState<any>(existingData?.ghData || null);
  const [isLoading, setIsLoading] = useState(false);
  const hasFetched = useRef(!!existingData);

  useEffect(() => {
    if (hasFetched.current) return;

    const generate = async () => {
      setIsLoading(true);
      try {
        const [url, ghResult] = await Promise.all([
          generateVisualization(product, passport),
          ghConnector.generateGeometry(product, {}) 
        ]);
        
        setImageUrl(url);
        const layoutData = ghResult?.layoutData || null;
        setGhData(layoutData);
        hasFetched.current = true;

        // Save to History
        await saveHistory({
          targetProduct: product,
          materials: passport,
          imageData: url,
          layoutData: layoutData
        });

      } catch (err) {
        console.error(err);
        alert("Failed to generate image.");
      } finally {
        setIsLoading(false);
      }
    };
    generate();
  }, [product, passport]);

  return (
    <div className="max-w-5xl mx-auto pb-12 w-full">
      <h2 className="text-2xl font-bold text-slate-900 mb-6 flex items-center gap-3">
        <div className="w-8 h-8 rounded-full bg-teal-100 flex items-center justify-center text-teal-700 text-sm font-bold">5</div>
        Final Visualization
      </h2>

      {isDowngraded && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 mb-6 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <div>
            <h3 className="font-bold text-amber-800 text-sm">Insufficient Materials Detected</h3>
            <p className="text-amber-700 text-sm mt-1">
              Your requested product was automatically downgraded to a smaller alternative solution due to material constraints.
            </p>
          </div>
        </div>
      )}

      {/* AI Render Section */}
      <div className="bg-white border border-slate-200 rounded-2xl p-3 overflow-hidden min-h-[300px] md:min-h-[500px] flex items-center justify-center relative shadow-sm mb-8">
        {isLoading ? (
          <div className="text-center p-6">
            <Loader2 className="w-12 h-12 text-teal-600 animate-spin mx-auto mb-6" />
            <h3 className="text-xl font-bold text-slate-900 mb-2">Rendering Photorealistic Visualization...</h3>
            <p className="text-slate-500">Processing structural mesh and textures via AI & GH.</p>
          </div>
        ) : imageUrl ? (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="w-full relative"
          >
            <img 
              src={imageUrl} 
              alt={`Visualization of ${product}`} 
              className="w-full h-auto rounded-xl shadow-lg"
              referrerPolicy="no-referrer"
            />
            <div className="absolute bottom-4 left-4 md:bottom-6 md:left-6 bg-white/90 backdrop-blur-md px-4 py-2 md:px-5 md:py-3 rounded-xl border border-white/20 shadow-lg max-w-[80%]">
              <div className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">Project</div>
              <div className="text-slate-900 font-bold text-sm md:text-lg truncate">{product}</div>
            </div>
          </motion.div>
        ) : (
          <div className="text-slate-400">Failed to load image</div>
        )}
      </div>

      {/* 3D Viewer Section */}
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="mb-8"
      >
        <h3 className="text-lg font-bold text-slate-900 mb-4 flex items-center gap-2">
          <Box className="w-5 h-5 text-teal-600" />
          Structural Layout (GH/Packrat)
        </h3>
        <div className="h-[400px] w-full">
          <ThreeViewer data={ghData} />
        </div>
      </motion.div>

      <div className="grid md:grid-cols-3 gap-6">
        <div className="bg-white border border-slate-200 p-6 rounded-xl shadow-sm">
          <h4 className="text-slate-900 font-bold mb-3 flex items-center gap-2">
            <Layers className="w-4 h-4 text-teal-600" />
            Materials Used
          </h4>
          <ul className="text-sm text-slate-500 space-y-2">
            {passport.slice(0, 5).map(m => (
              <li key={m.id} className="flex items-center gap-2">
                <div className="w-1.5 h-1.5 bg-teal-400 rounded-full shrink-0" />
                <span className="truncate">{m.name}</span>
              </li>
            ))}
            {passport.length > 5 && <li className="pl-3.5 text-slate-400 italic">...and {passport.length - 5} more</li>}
          </ul>
        </div>
        
        <div className="bg-white border border-slate-200 p-6 rounded-xl shadow-sm">
          <h4 className="text-slate-900 font-bold mb-3 flex items-center gap-2">
            <FileText className="w-4 h-4 text-teal-600" />
            Documentation
          </h4>
          <p className="text-sm text-slate-500 mb-4 leading-relaxed">
            Download the technical drawings, structural analysis report, and material passport for certification.
          </p>
          <button className="text-teal-600 text-sm font-bold hover:text-teal-700 flex items-center gap-1 group">
            Export PDF Package 
            <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
          </button>
        </div>
        
        <div className="bg-slate-50 border border-slate-200 p-6 rounded-xl flex items-center justify-center">
          <button 
            onClick={() => window.location.reload()}
            className="bg-white border border-slate-300 hover:bg-slate-50 text-slate-900 font-bold py-3 px-6 rounded-xl transition-all w-full shadow-sm hover:shadow-md"
          >
            Start New Project
          </button>
        </div>
      </div>
      
      <div className="mt-8 pt-6 border-t border-slate-100 flex flex-col sm:flex-row justify-between gap-4">
        <button 
          onClick={onBack}
          className="flex items-center justify-center gap-2 px-6 py-3 rounded-lg text-slate-600 hover:bg-slate-100 font-medium transition-colors w-full sm:w-auto"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Feasibility
        </button>

        <button 
          onClick={onBackToPassport}
          className="flex items-center justify-center gap-2 px-6 py-3 rounded-lg text-teal-700 bg-teal-50 hover:bg-teal-100 font-medium transition-colors w-full sm:w-auto"
        >
          <FileText className="w-4 h-4" />
          Back to Passport
        </button>
      </div>
    </div>
  );
};

// --- Phase 6: History Gallery ---

const HistoryGallery = ({ onLoadHistory }: { onLoadHistory: (item: HistoryItem) => void }) => {
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const loadData = async () => {
    try {
      const data = await fetchHistory();
      setHistory(data);
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleClear = async () => {
    if (!confirm("Are you sure you want to clear all history?")) return;
    await clearHistory();
    loadData();
  };

  return (
    <div className="max-w-6xl mx-auto">
      <div className="flex items-center justify-between mb-8">
        <h2 className="text-2xl font-bold text-slate-900 flex items-center gap-3">
          <History className="text-teal-600" />
          Design History
        </h2>
        {history.length > 0 && (
          <button 
            onClick={handleClear}
            className="text-rose-600 hover:bg-rose-50 px-4 py-2 rounded-lg text-sm font-medium transition-colors flex items-center gap-2"
          >
            <Trash2 className="w-4 h-4" />
            Clear All
          </button>
        )}
      </div>

      {isLoading ? (
        <div className="flex justify-center py-20">
          <Loader2 className="w-8 h-8 text-teal-600 animate-spin" />
        </div>
      ) : history.length === 0 ? (
        <div className="text-center py-20 bg-slate-50 rounded-2xl border border-slate-200 border-dashed">
          <History className="w-12 h-12 text-slate-300 mx-auto mb-4" />
          <p className="text-slate-500">No design history found.</p>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {history.map((item) => (
            <div 
              key={item.id}
              onClick={() => onLoadHistory(item)}
              className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm hover:shadow-md transition-all cursor-pointer group"
            >
              <div className="aspect-video bg-slate-100 relative overflow-hidden">
                <img src={item.imageData} alt={item.targetProduct} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                <div className="absolute inset-0 bg-black/0 group-hover:bg-black/10 transition-colors" />
              </div>
              <div className="p-5">
                <div className="flex justify-between items-start mb-2">
                  <h3 className="font-bold text-slate-900 text-lg group-hover:text-teal-600 transition-colors">{item.targetProduct}</h3>
                  <span className="text-xs font-mono text-slate-400 bg-slate-50 px-2 py-1 rounded">#{item.id}</span>
                </div>
                <div className="flex items-center gap-2 text-xs text-slate-500 mb-4">
                  <Calendar className="w-3 h-3" />
                  {new Date(item.timestamp).toLocaleDateString()}
                </div>
                <div className="flex flex-wrap gap-1">
                  {item.materials.slice(0, 3).map((m, i) => (
                    <span key={i} className="text-[10px] bg-slate-100 text-slate-500 px-2 py-1 rounded-full">
                      {m.name}
                    </span>
                  ))}
                  {item.materials.length > 3 && (
                    <span className="text-[10px] bg-slate-100 text-slate-500 px-2 py-1 rounded-full">+{item.materials.length - 3}</span>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

// --- Main App Component ---

export default function App() {
  const [step, setStep] = useState(1);
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const [ghEnabled, setGhEnabled] = useState(false);
  
  // Data State
  const [scannedMaterials, setScannedMaterials] = useState<MaterialItem[]>([]);
  const [scannedImage, setScannedImage] = useState<string>("");
  const [passport, setPassport] = useState<MaterialPassportItem[]>([]);
  const [targetProduct, setTargetProduct] = useState("");
  const [isDowngraded, setIsDowngraded] = useState(false);
  
  // History State
  const [historyData, setHistoryData] = useState<{ imageUrl: string, ghData: any } | undefined>(undefined);

  // Update GH Connector when toggle changes
  useEffect(() => {
    ghConnector.setEnabled(ghEnabled);
  }, [ghEnabled]);

  const handleScanComplete = (materials: MaterialItem[], image: string) => {
    setScannedMaterials(materials);
    setScannedImage(image);
    setStep(2); // Move to Review
  };

  const handlePassportGenerated = (data: MaterialPassportItem[]) => {
    setPassport(data);
    setStep(4); // Move to Feasibility
  };

  const handleFeasibilityResult = (product: string, result: FeasibilityResult) => {
    setTargetProduct(product);
    setIsDowngraded(!result.isSufficient);
    setHistoryData(undefined); // Reset history data when generating new
    setStep(5);
  };

  const handleLoadHistory = (item: HistoryItem) => {
    setTargetProduct(item.targetProduct);
    setPassport(item.materials);
    setHistoryData({ imageUrl: item.imageData, ghData: item.layoutData });
    setStep(5);
  };

  return (
    <div className="flex h-screen bg-white text-slate-900 font-sans overflow-hidden">
      {/* Sidebar */}
      <Sidebar 
        currentStep={step === 1.5 ? 1 : step} 
        setStep={setStep} 
        isMobileOpen={isMobileOpen}
        setIsMobileOpen={setIsMobileOpen}
      />

      {/* Main Content */}
      <div className="flex-1 flex flex-col h-full overflow-hidden relative">
        {/* Top Bar (Mobile Toggle + GH Toggle) */}
        <header className="h-16 border-b border-slate-200 flex items-center justify-between px-6 bg-white shrink-0 z-10">
          <button 
            className="md:hidden p-2 -ml-2 text-slate-500"
            onClick={() => setIsMobileOpen(true)}
          >
            <Menu className="w-6 h-6" />
          </button>
          
          <div className="ml-auto">
            <GHToggle enabled={ghEnabled} setEnabled={setGhEnabled} />
          </div>
        </header>

        {/* Scrollable Content Area */}
        <main className="flex-1 overflow-y-auto p-6 md:p-12 scroll-smooth">
          <AnimatePresence mode="wait">
            {step === 1 && (
              <motion.div key="step1" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.3 }}>
                <Phase1Scan onScanComplete={handleScanComplete} />
              </motion.div>
            )}

            {step === 2 && (
              <motion.div key="step2" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.3 }}>
                <Phase2Review 
                  materials={scannedMaterials} 
                  image={scannedImage} 
                  onNext={() => setStep(3)}
                  onBack={() => setStep(1)}
                />
              </motion.div>
            )}

            {step === 3 && (
              <motion.div key="step3" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.3 }}>
                <Phase3Passport 
                  materials={scannedMaterials} 
                  onNext={handlePassportGenerated}
                  onBack={() => setStep(2)}
                />
              </motion.div>
            )}

            {step === 4 && (
              <motion.div key="step4" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.3 }}>
                <Phase4Feasibility 
                  passport={passport} 
                  onNext={handleFeasibilityResult}
                  onBack={() => setStep(3)}
                />
              </motion.div>
            )}

            {step === 5 && (
              <motion.div key="step5" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.3 }}>
                <Phase5Visualization 
                  product={targetProduct} 
                  passport={passport}
                  onBack={() => setStep(4)}
                  onBackToPassport={() => setStep(3)}
                  isDowngraded={isDowngraded}
                  existingData={historyData}
                />
              </motion.div>
            )}

            {step === 6 && (
              <motion.div key="step6" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.3 }}>
                <HistoryGallery onLoadHistory={handleLoadHistory} />
              </motion.div>
            )}
          </AnimatePresence>
        </main>
      </div>
    </div>
  );
}
