import { LanguageSelector } from '../navigation/LanguageSelector';
import { UiText, ui } from '../../i18n/UiText';
import React, { useState } from 'react';
import {
  Activity,
  AlertCircle,
  ArrowRight,
  Brain,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Compass,
  Crosshair,
  Database,
  ExternalLink,
  Eye,
  FileCheck,
  FileText,
  Heart,
  HelpCircle,
  Info,
  Layers,
  Lock,
  Menu,
  Moon,
  Play,
  RotateCcw,
  Search,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  Sparkles,
  Sun,
  TrendingUp,
  UploadCloud,
  X,
  Zap,
} from 'lucide-react';
import { LandingHeroVisual } from './LandingHeroVisual';
import '../public-facing.css';

export interface LandingPageProps {
  onExploreDemo: () => void;
  onGetStarted: () => void;
  onNavigateToAuth?: (mode?: 'login' | 'register') => void;
  isDark: boolean;
  onToggleTheme: () => void;
}

export const LandingPage: React.FC<LandingPageProps> = ({
  onExploreDemo,
  onGetStarted,
  onNavigateToAuth,
  isDark,
  onToggleTheme,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [signInModalOpen, setSignInModalOpen] = useState(false);
  const [signInRole, setSignInRole] = useState<'guest' | 'clinician' | 'patient'>('guest');
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);
  const [activeInterpretationTab, setActiveInterpretationTab] = useState<'hepatic' | 'lipid' | 'glycemic'>('hepatic');

  const scrollToSection = (id: string) => {
    setMobileMenuOpen(false);
    const element = document.getElementById(id);
    if (element) {
      element.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const handleSignInSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSignInModalOpen(false);
    onExploreDemo();
  };

  return (
    <div className="public-landing min-h-screen overflow-x-hidden text-slate-900 dark:text-slate-100 font-sans selection:bg-cyan-500/30 selection:text-cyan-200">
      {/* =========================================================================
          1. NAVIGATION BAR
      ========================================================================= */}
      <header className="sticky top-0 z-40 w-full border-b border-slate-200/80 dark:border-slate-800/80 bg-white/90 dark:bg-[#050811]/90 backdrop-blur-md transition-colors">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-16 sm:h-20 flex items-center justify-between gap-2 min-w-0">
          {/* Brand Logo */}
          <button
            type="button"
            onClick={() => scrollToSection('hero')}
            className="flex items-center gap-2 group cursor-pointer focus:outline-none min-w-0 shrink"
            aria-label={ui("MedLens AI Home")}
          >
            <div className="relative flex items-center justify-center w-8 h-8 sm:w-10 sm:h-10 rounded-xl bg-gradient-to-br from-cyan-500 to-blue-600 text-white shadow-md shadow-cyan-500/20 group-hover:scale-105 transition-transform shrink-0">
              <Crosshair className="w-4 h-4 sm:w-5 sm:h-5 text-white" />
              <div className="absolute inset-0 rounded-xl border border-white/20" />
            </div>
            <div className="text-left min-w-0">
              <div className="flex items-center gap-1 font-display text-sm sm:text-lg font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap">
                <span><UiText value={"MedLens"} /></span>
                <span className="text-cyan-500"><UiText value={"AI"} /></span>
              </div>
              <div className="hidden sm:block text-[10px] font-mono tracking-widest text-slate-500 dark:text-slate-400 uppercase -mt-0.5 truncate">
                <UiText value={"Healthcare Intelligence"} /></div>
            </div>
          </button>

          {/* Desktop Navigation Links */}
          <nav className="hidden lg:flex items-center gap-7 text-xs font-semibold tracking-wide text-slate-600 dark:text-slate-300">
            <button
              type="button"
              onClick={() => scrollToSection('hero')}
              className="hover:text-cyan-600 dark:hover:text-cyan-400 transition-colors cursor-pointer"
            >
              <UiText value={"Home"} /></button>
            <button
              type="button"
              onClick={() => scrollToSection('features')}
              className="hover:text-cyan-600 dark:hover:text-cyan-400 transition-colors cursor-pointer"
            >
              <UiText value={"Features"} /></button>
            <button
              type="button"
              onClick={() => scrollToSection('how-it-works')}
              className="hover:text-cyan-600 dark:hover:text-cyan-400 transition-colors cursor-pointer"
            >
              <UiText value={"How It Works"} /></button>
            <button
              type="button"
              onClick={() => scrollToSection('security')}
              className="hover:text-cyan-600 dark:hover:text-cyan-400 transition-colors cursor-pointer"
            >
              <UiText value={"Privacy & Security"} /></button>
            <button
              type="button"
              onClick={() => scrollToSection('about')}
              className="hover:text-cyan-600 dark:hover:text-cyan-400 transition-colors cursor-pointer"
            >
              <UiText value={"About"} /></button>
          </nav>

          {/* Right Action Buttons */}
          <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
            <LanguageSelector variant="compact" />
            {/* Theme Toggle Button */}
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={ui("Toggle visual theme")}
              className="p-2 rounded-lg text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              {isDark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-slate-700" />}
            </button>

            {/* Sign In Trigger */}
            <button
              type="button"
              onClick={() => {
                if (onNavigateToAuth) {
                  onNavigateToAuth('login');
                } else {
                  setSignInModalOpen(true);
                }
              }}
              className="hidden sm:inline-flex items-center justify-center px-3.5 py-2 rounded-lg text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 transition-colors cursor-pointer whitespace-nowrap"
            >
              <UiText value={"Sign In"} /></button>

            {/* Get Started Button */}
            <button
              type="button"
              onClick={onGetStarted}
              className="hidden sm:inline-flex items-center gap-1.5 px-4 py-2 sm:px-5 sm:py-2.5 rounded-lg text-xs font-semibold text-slate-950 bg-gradient-to-r from-cyan-400 to-cyan-500 hover:from-cyan-300 hover:to-cyan-400 shadow-sm shadow-cyan-500/30 transition-all cursor-pointer hover:shadow-md hover:scale-[1.02] whitespace-nowrap"
            >
              <span><UiText value={"Get Started"} /></span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>

            {/* Mobile Hamburger Toggle */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label={ui("Toggle mobile menu")}
              className="lg:hidden p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Navigation Drawer */}
        {mobileMenuOpen && (
          <div className="lg:hidden border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-[#070D1C] px-4 pt-3 pb-5 space-y-2.5 animate-in slide-in-from-top-2 duration-200">
            <button
              type="button"
              onClick={() => scrollToSection('hero')}
              className="w-full text-left py-2 px-3 rounded-lg text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <UiText value={"Home"} /></button>
            <button
              type="button"
              onClick={() => scrollToSection('features')}
              className="w-full text-left py-2 px-3 rounded-lg text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <UiText value={"Features"} /></button>
            <button
              type="button"
              onClick={() => scrollToSection('how-it-works')}
              className="w-full text-left py-2 px-3 rounded-lg text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <UiText value={"How It Works"} /></button>
            <button
              type="button"
              onClick={() => scrollToSection('security')}
              className="w-full text-left py-2 px-3 rounded-lg text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <UiText value={"Privacy & Security"} /></button>
            <button
              type="button"
              onClick={() => scrollToSection('about')}
              className="w-full text-left py-2 px-3 rounded-lg text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <UiText value={"About MedLens AI"} /></button>
            <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex flex-col gap-2">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  if (onNavigateToAuth) {
                    onNavigateToAuth('login');
                  } else {
                    setSignInModalOpen(true);
                  }
                }}
                className="w-full text-center py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold"
              >
                <UiText value={"Sign In"} /></button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onExploreDemo();
                }}
                className="w-full text-center py-2.5 rounded-lg bg-cyan-500 text-slate-950 font-semibold text-xs"
              >
                <UiText value={"Launch Synthetic Demo"} /></button>
            </div>
          </div>
        )}
      </header>

      {/* =========================================================================
          2. HERO SECTION
      ========================================================================= */}
      <section
        id="hero"
        className="relative pt-12 pb-20 sm:pt-16 sm:pb-28 lg:pt-20 lg:pb-32 overflow-hidden border-b border-slate-200/70 dark:border-slate-800/80"
      >
        {/* Background Ambient Glow & Beam Effects */}
        <div className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 w-full max-w-7xl h-full -z-10 overflow-hidden">
          <div className="absolute -top-32 left-1/4 w-[500px] h-[500px] rounded-full bg-cyan-500/10 dark:bg-cyan-500/15 blur-[120px]" />
          <div className="absolute top-1/3 right-1/4 w-[420px] h-[420px] rounded-full bg-blue-600/10 dark:bg-blue-600/15 blur-[100px]" />
        </div>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-8 items-center">
            {/* Left Content Column */}
            <div className="hero-copy lg:col-span-6 space-y-6 text-center lg:text-left">
              {/* Product Badge */}
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full border border-cyan-500/30 bg-cyan-500/10 text-cyan-700 dark:text-cyan-300 text-xs font-semibold tracking-wide">
                <Sparkles className="w-3.5 h-3.5 text-cyan-500 shrink-0" />
                <span><UiText value={"Next-Generation Healthcare Intelligence"} /></span>
                <span className="w-1 h-1 rounded-full bg-cyan-400" />
                <span className="font-mono text-[11px] font-normal text-cyan-600 dark:text-cyan-400">
                  <UiText value={"Gemini 2.5 + Z-Anatomy"} /></span>
              </div>

              {/* Main Headline */}
              <h1 className="font-display text-3xl sm:text-4xl md:text-5xl lg:text-6xl font-extrabold tracking-tight text-slate-900 dark:text-white leading-[1.12]">
                <UiText value={"See Beyond the Numbers."} /><UiText value={' '} />
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-cyan-500 via-sky-400 to-blue-500">
                  <UiText value={"Understand Your Health."} /></span>
              </h1>

              {/* Supporting Description */}
              <p className="max-w-2xl mx-auto lg:mx-0 text-base sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed">
                <UiText value={"Transform complex medical reports into clear, AI-powered insights and explore the science behind your results through interactive 3D human anatomy."} /></p>

              {/* Call-to-Action Buttons */}
              <div className="pt-2 flex flex-col sm:flex-row items-center justify-center lg:justify-start gap-3 sm:gap-4">
                <button
                  type="button"
                  onClick={onGetStarted}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl text-sm font-semibold text-slate-950 bg-gradient-to-r from-cyan-400 via-cyan-500 to-sky-400 hover:from-cyan-300 hover:to-sky-300 shadow-md shadow-cyan-500/30 hover:shadow-lg transition-all cursor-pointer hover:scale-[1.02]"
                >
                  <span><UiText value={"Get Started"} /></span>
                  <ArrowRight className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={onExploreDemo}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl text-sm font-semibold text-slate-800 dark:text-slate-100 bg-white/80 dark:bg-[#0B1426]/90 hover:bg-slate-100 dark:hover:bg-[#111C35] border border-slate-300 dark:border-slate-700/80 hover:border-cyan-500/50 transition-all cursor-pointer shadow-xs"
                >
                  <Play className="w-4 h-4 text-cyan-500 fill-cyan-500/20" />
                  <span><UiText value={"Explore Demo (Synthetic Data)"} /></span>
                </button>
              </div>

              {/* Privacy Guarantee Pill */}
              <div className="pt-3 flex flex-wrap items-center justify-center lg:justify-start gap-x-5 gap-y-2 text-xs text-slate-500 dark:text-slate-400">
                <span className="flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-cyan-500 shrink-0" />
                  <span><UiText value={"No Private Health Data Exposed"} /></span>
                </span>
                <span className="flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                  <span><UiText value={"Synthetic Data Playground"} /></span>
                </span>
                <span className="flex items-center gap-1.5">
                  <Lock className="w-4 h-4 text-blue-500 shrink-0" />
                  <span><UiText value={"Client-Side Privacy Standard"} /></span>
                </span>
              </div>
            </div>

            {/* Static licensed anatomical artwork; the interactive atlas lives in the workspace. */}
            <div className="lg:col-span-6 flex items-center justify-center">
              <LandingHeroVisual />
            </div>
          </div>
        </div>
      </section>

      {/* =========================================================================
          3. SECTION 1: CORE PLATFORM CAPABILITIES
      ========================================================================= */}
      <section id="features" className="py-20 sm:py-28 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-3xl mx-auto space-y-3">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-cyan-500/30 bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 text-xs font-semibold uppercase tracking-wider font-mono">
            <UiText value={"Platform Architecture"} /></div>
          <h2 className="font-display text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight text-slate-900 dark:text-white">
            <UiText value={"Core Healthcare Intelligence Capabilities"} /></h2>
          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400 leading-relaxed">
            <UiText value={"MedLens AI bridges the gap between dense numerical laboratory printouts and clinical comprehension through multimodal synthesis and spatial anatomical correlation."} /></p>
        </div>

        <div className="mt-14 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[
            {
              icon: FileText,
              title: 'Multi-Modal Report Ingestion',
              desc: 'Seamlessly processes laboratory PDFs, smartphone camera scans, and electronic portal printouts with automated layout analysis and unit normalization.',
              badge: 'PDF · Scans · EHR',
            },
            {
              icon: Compass,
              title: 'Spatial 3D Anatomical Mapping',
              desc: 'Directly links extracted laboratory values to their corresponding organ systems across 1,600+ real anatomical structures in the Z-Anatomy reference atlas.',
              badge: 'Z-Anatomy Atlas',
            },
            {
              icon: Brain,
              title: 'Contextual Clinical Synthesis',
              desc: 'Leverages medical-grade AI reasoning to explain complex biomarkers in accessible, everyday language while maintaining strict physiological precision.',
              badge: 'Gemini 2.5 Logic',
            },
            {
              icon: TrendingUp,
              title: 'Longitudinal Trend Analysis',
              desc: 'Tracks multi-report biomarker trajectories over time, identifying rate-of-change shifts, positive improvements, and emerging clinical trends.',
              badge: 'Trajectory Engine',
            },
            {
              icon: Activity,
              title: 'Physician Discussion Guides',
              desc: 'Generates structured, clinically relevant discussion prompts to help patients and caregivers prepare for meaningful doctor consultations.',
              badge: 'Doctor-Ready',
            },
            {
              icon: Lock,
              title: 'Zero-Knowledge Privacy Architecture',
              desc: 'Architected with ephemeral client-side memory pipelines, strict zero-tracker guarantees, and instant one-click vault sanitization.',
              badge: 'Privacy Standard',
            },
          ].map((feature) => (
            <div
              key={feature.title}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1222] p-6 shadow-xs hover:border-cyan-500/50 hover:shadow-lg hover:shadow-cyan-500/5 transition-all group flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between pb-4">
                  <div className="p-2.5 rounded-xl border border-cyan-500/30 bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 group-hover:scale-110 transition-transform">
                    <feature.icon className="w-5 h-5" />
                  </div>
                  <span className="font-mono text-[10px] px-2 py-0.5 rounded border border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-900/60">
                    <UiText value={feature.badge} />
                  </span>
                </div>
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-white mt-1">
                  <UiText value={feature.title} />
                </h3>
                <p className="mt-2 text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  <UiText value={feature.desc} />
                </p>
              </div>

              <div className="mt-5 pt-3 border-t border-slate-100 dark:border-slate-800/80 flex items-center gap-1 text-xs font-semibold text-cyan-600 dark:text-cyan-400 group-hover:gap-2 transition-all">
                <span><UiText value={"Explore capability"} /></span>
                <ChevronRight className="w-3.5 h-3.5" />
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* =========================================================================
          4. SECTION 2: HOW MEDLENS AI WORKS
      ========================================================================= */}
      <section
        id="how-it-works"
        className="py-20 sm:py-28 bg-slate-100/60 dark:bg-[#060B17] border-y border-slate-200/80 dark:border-slate-800/80"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto space-y-3">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-cyan-500/30 bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 text-xs font-semibold uppercase tracking-wider font-mono">
              <UiText value={"Four-Phase Workflow"} /></div>
            <h2 className="font-display text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight text-slate-900 dark:text-white">
              <UiText value={"How MedLens AI Works"} /></h2>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400 leading-relaxed">
              <UiText value={"From raw document ingestion to 3D spatial reasoning in four intuitive steps."} /></p>
          </div>

          <div className="mt-14 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 relative">
            {[
              {
                step: '01',
                title: 'Secure Ingestion',
                subtitle: 'Document Parsing',
                desc: 'Upload standard laboratory PDFs, clinic summaries, or high-resolution mobile camera captures.',
                icon: UploadCloud,
              },
              {
                step: '02',
                title: 'Biomarker Extraction',
                subtitle: 'Unit Normalization',
                desc: 'Gemini 2.5 extracts values, reference intervals, and flags abnormal markers with clinical precision.',
                icon: Database,
              },
              {
                step: '03',
                title: '3D Spatial Mapping',
                subtitle: 'Anatomical Synthesis',
                desc: 'Extracted parameters automatically correlate with organs and vascular networks in the 3D human atlas.',
                icon: Layers,
              },
              {
                step: '04',
                title: 'Clinical Intelligence',
                subtitle: 'Actionable Insights',
                desc: 'Receive plain-language summaries, physician question prompts, and longitudinal health trend charts.',
                icon: Sparkles,
              },
            ].map((step) => (
              <div
                key={step.step}
                className="relative rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1222] p-6 shadow-xs flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between pb-4">
                    <span className="font-mono text-2xl font-black text-cyan-500/40 dark:text-cyan-500/30">
                      <UiText value={step.step} />
                    </span>
                    <div className="p-2 rounded-lg bg-cyan-500/10 border border-cyan-500/20 text-cyan-600 dark:text-cyan-400">
                      <step.icon className="w-4 h-4" />
                    </div>
                  </div>
                  <div className="text-[11px] font-mono uppercase tracking-wider text-cyan-600 dark:text-cyan-400">
                    <UiText value={step.subtitle} />
                  </div>
                  <h3 className="font-display text-base font-bold text-slate-900 dark:text-white mt-1">
                    <UiText value={step.title} />
                  </h3>
                  <p className="mt-2 text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                    <UiText value={step.desc} />
                  </p>
                </div>

                <div className="mt-6 pt-3 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between text-[11px] font-mono text-slate-400">
                  <span><UiText value={"Automated Pipeline"} /></span>
                  <CheckCircle2 className="w-3.5 h-3.5 text-cyan-500" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* =========================================================================
          6. SECTION 4: AI-POWERED MEDICAL REPORT INTERPRETATION
      ========================================================================= */}
      <section className="py-20 sm:py-28 bg-slate-100/60 dark:bg-[#060B17] border-y border-slate-200/80 dark:border-slate-800/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto space-y-3">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-cyan-500/30 bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 text-xs font-semibold uppercase tracking-wider font-mono">
              <UiText value={"Clarity Transformation"} /></div>
            <h2 className="font-display text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight text-slate-900 dark:text-white">
              <UiText value={"AI-Powered Report Interpretation"} /></h2>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400 leading-relaxed">
              <UiText value={"Compare a traditional cryptic laboratory printout with the structured clarity synthesized by MedLens AI."} /></p>
          </div>

          {/* Interactive Example Selector */}
          <div className="mt-10 flex items-center justify-center gap-2">
            {[
              { id: 'hepatic', label: 'Liver Panel (ALT / AST)' },
              { id: 'lipid', label: 'Lipid Panel (LDL / Triglycerides)' },
              { id: 'glycemic', label: 'Metabolic (HbA1c / Glucose)' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveInterpretationTab(tab.id as 'hepatic' | 'lipid' | 'glycemic')}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  activeInterpretationTab === tab.id
                    ? 'bg-cyan-500 text-slate-950 shadow-sm'
                    : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-cyan-500 border border-slate-200 dark:border-slate-700'
                }`}
              >
                <UiText value={tab.label} />
              </button>
            ))}
          </div>

          {/* Comparison Cards: Before vs After */}
          <div className="mt-8 grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Raw Cryptic Lab Report (Left) */}
            <div className="rounded-2xl border border-slate-300 dark:border-slate-800 bg-white dark:bg-[#0B1222] p-6 shadow-sm flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
                  <span className="font-mono text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase">
                    <UiText value={"Traditional Lab Printout"} /></span>
                  <span className="text-[10px] px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500 font-mono">
                    <UiText value={"RAW VALUE"} /></span>
                </div>

                <div className="mt-5 space-y-3 font-mono text-xs">
                  {activeInterpretationTab === 'hepatic' && (
                    <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                      <div className="flex justify-between font-bold text-slate-800 dark:text-slate-200">
                        <span><UiText value={"ALT (SGPT)"} /></span>
                        <span className="text-rose-600 dark:text-rose-400"><UiText value={"58 H [ 7 - 56 U/L ]"} /></span>
                      </div>
                      <div className="flex justify-between text-slate-500 mt-1 text-[11px]">
                        <span><UiText value={"AST (SGOT)"} /></span>
                        <span><UiText value={"42 H [ 10 - 40 U/L ]"} /></span>
                      </div>
                      <div className="mt-3 text-[11px] text-slate-400 leading-normal font-sans">
                        <UiText value={"Specimen: Serum · Method: Enzymatic Rate · Verified: 10/18/2026"} /></div>
                    </div>
                  )}

                  {activeInterpretationTab === 'lipid' && (
                    <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                      <div className="flex justify-between font-bold text-slate-800 dark:text-slate-200">
                        <span><UiText value={"LDL-C (CALC)"} /></span>
                        <span className="text-rose-600 dark:text-rose-400"><UiText value={"144 H [ &lt; 100 mg/dL ]"} /></span>
                      </div>
                      <div className="flex justify-between text-slate-500 mt-1 text-[11px]">
                        <span><UiText value={"TRIGLYCERIDES"} /></span>
                        <span className="text-amber-500"><UiText value={"180 H [ &lt; 150 mg/dL ]"} /></span>
                      </div>
                      <div className="mt-3 text-[11px] text-slate-400 leading-normal font-sans">
                        <UiText value={"Friedewald equation utilized · Fasting specimen confirmed"} /></div>
                    </div>
                  )}

                  {activeInterpretationTab === 'glycemic' && (
                    <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                      <div className="flex justify-between font-bold text-slate-800 dark:text-slate-200">
                        <span><UiText value={"HEMOGLOBIN A1C"} /></span>
                        <span className="text-amber-500"><UiText value={"5.9 H [ &lt; 5.7 % ]"} /></span>
                      </div>
                      <div className="flex justify-between text-slate-500 mt-1 text-[11px]">
                        <span><UiText value={"GLUCOSE, FASTING"} /></span>
                        <span className="text-amber-500"><UiText value={"108 H [ 70 - 99 mg/dL ]"} /></span>
                      </div>
                      <div className="mt-3 text-[11px] text-slate-400 leading-normal font-sans">
                        <UiText value={"NGSP certified HPLC methodology · Whole blood EDTA"} /></div>
                    </div>
                  )}
                </div>
              </div>

              <div className="mt-6 pt-3 border-t border-slate-200 dark:border-slate-800 text-[11px] text-slate-400 italic">
                <UiText value={"Isolated numbers provide zero biological context, systemic relationships, or physician guidance."} /></div>
            </div>

            {/* MedLens AI Structured Interpretation (Right) */}
            <div className="rounded-2xl border border-cyan-500/50 bg-white dark:bg-[#081226] p-6 shadow-md shadow-cyan-500/5 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between pb-3 border-b border-cyan-500/20">
                  <span className="font-mono text-xs font-semibold text-cyan-600 dark:text-cyan-400 uppercase flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-cyan-500" />
                    <UiText value={"MedLens AI Context Synthesis"} /></span>
                  <span className="text-[10px] px-2 py-0.5 rounded bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 font-mono font-medium border border-cyan-500/30">
                    <UiText value={"CLINICAL SYNTHESIS"} /></span>
                </div>

                <div className="mt-4 space-y-3 text-xs sm:text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
                  {activeInterpretationTab === 'hepatic' && (
                    <>
                      <div className="font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                        <AlertCircle className="w-4 h-4 text-amber-500" />
                        <span><UiText value={"Mild Hepatocellular Transaminase Shift"} /></span>
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-300">
                        <UiText value={"Your ALT is mildly elevated at 58 U/L (reference threshold 56). This specific enzyme resides inside liver cells. When paired with elevated triglycerides, it typically indicates early metabolic liver stress rather than acute tissue damage."} /></p>
                      <div className="p-3 rounded-lg bg-cyan-500/10 border border-cyan-500/20 text-xs text-cyan-800 dark:text-cyan-200 space-y-1">
                        <span className="font-semibold"><UiText value={"Suggested Questions for Your Clinician:"} /></span>
                        <ul className="list-disc pl-4 text-[11px] space-y-0.5 text-slate-600 dark:text-slate-300">
                          <li><UiText value={"Would a 12-week follow-up panel assess whether dietary changes reverse this?"} /></li>
                          <li><UiText value={"Could an ultrasound evaluate hepatic fat infiltration?"} /></li>
                        </ul>
                      </div>
                    </>
                  )}

                  {activeInterpretationTab === 'lipid' && (
                    <>
                      <div className="font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                        <AlertCircle className="w-4 h-4 text-rose-500" />
                        <span><UiText value={"Atherogenic Cardiovascular Lipid Pattern"} /></span>
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-300">
                        <UiText value={"Elevated LDL cholesterol (144 mg/dL) coupled with triglycerides (180 mg/dL) indicates an atherogenic lipid phenotype. In the bloodstream, these particles can penetrate arterial endothelial walls over time."} /></p>
                      <div className="p-3 rounded-lg bg-cyan-500/10 border border-cyan-500/20 text-xs text-cyan-800 dark:text-cyan-200 space-y-1">
                        <span className="font-semibold"><UiText value={"Suggested Questions for Your Clinician:"} /></span>
                        <ul className="list-disc pl-4 text-[11px] space-y-0.5 text-slate-600 dark:text-slate-300">
                          <li><UiText value={"What is my calculated 10-year ASCVD cardiovascular risk score?"} /></li>
                          <li><UiText value={"Would lifestyle changes alone be recommended for the next 3 to 6 months?"} /></li>
                        </ul>
                      </div>
                    </>
                  )}

                  {activeInterpretationTab === 'glycemic' && (
                    <>
                      <div className="font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                        <AlertCircle className="w-4 h-4 text-amber-500" />
                        <span><UiText value={"Early Prediabetes Glycemic Signal"} /></span>
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-300">
                        <UiText value={"HbA1c reflects average 90-day blood sugar. Your 5.9% reading places you in the early prediabetes tier (5.7 - 6.4%). Intervening now with structured physical activity provides high reversibility."} /></p>
                      <div className="p-3 rounded-lg bg-cyan-500/10 border border-cyan-500/20 text-xs text-cyan-800 dark:text-cyan-200 space-y-1">
                        <span className="font-semibold"><UiText value={"Suggested Questions for Your Clinician:"} /></span>
                        <ul className="list-disc pl-4 text-[11px] space-y-0.5 text-slate-600 dark:text-slate-300">
                          <li><UiText value={"What target HbA1c reduction should we aim for over the next 6 months?"} /></li>
                          <li><UiText value={"Would a structured nutrition plan help stabilize post-meal glucose spikes?"} /></li>
                        </ul>
                      </div>
                    </>
                  )}
                </div>
              </div>

              <div className="mt-5 pt-3 border-t border-cyan-500/20 flex items-center justify-between text-[11px] text-cyan-600 dark:text-cyan-400 font-mono">
                <span><UiText value={"Directly Linked to 3D Anatomy"} /></span>
                <CheckCircle2 className="w-4 h-4" />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* =========================================================================
          7. SECTION 5: SUPPORTED DOCUMENT FORMATS
      ========================================================================= */}
      <section className="py-20 sm:py-28 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-3xl mx-auto space-y-3">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-cyan-500/30 bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 text-xs font-semibold uppercase tracking-wider font-mono">
            <UiText value={"Universal Ingestion"} /></div>
          <h2 className="font-display text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight text-slate-900 dark:text-white">
            <UiText value={"Supported Document Formats"} /></h2>
          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400 leading-relaxed">
            <UiText value={"Engineered to process diverse clinical formats without requiring manual data re-entry."} /></p>
        </div>

        <div className="mt-14 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {[
            {
              title: 'Standard Lab PDFs',
              sources: 'Quest, LabCorp, BioReference, Hospital Portals',
              desc: 'Vector and scanned PDF documents with table parsing and automated reference range matching.',
              badge: 'PDF',
            },
            {
              title: 'Mobile Scans & Photos',
              sources: 'Camera captures, paper records, printed charts',
              desc: 'Optical character normalization handles skew, shadows, and low-contrast physical paper prints.',
              badge: 'PNG · JPG',
            },
            {
              title: 'Patient Portal Exports',
              sources: 'Epic MyChart, Cerner, NHS App, AthenaHealth',
              desc: 'Direct electronic health summaries and clinical visit discharge reports.',
              badge: 'EHR',
            },
            {
              title: 'Structured Clinical Files',
              sources: 'FHIR / HL7 records, JSON, structured CSVs',
              desc: 'Direct machine-readable biomarker feeds with full metadata retention and timestamp matching.',
              badge: 'JSON · CSV',
            },
          ].map((item) => (
            <div
              key={item.title}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1222] p-6 shadow-xs flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between pb-3">
                  <span className="font-mono text-xs font-semibold px-2 py-0.5 rounded bg-cyan-500/15 text-cyan-600 dark:text-cyan-400 border border-cyan-500/30">
                    <UiText value={item.badge} />
                  </span>
                  <FileCheck className="w-4 h-4 text-slate-400" />
                </div>
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-white mt-2">
                  <UiText value={item.title} />
                </h3>
                <div className="text-[11px] text-cyan-600 dark:text-cyan-400 font-medium mt-1">
                  <UiText value={item.sources} />
                </div>
                <p className="mt-2.5 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  <UiText value={item.desc} />
                </p>
              </div>

              <div className="mt-5 pt-3 border-t border-slate-100 dark:border-slate-800 text-[10px] font-mono text-slate-400">
                <UiText value={"Automated Table Extraction"} /></div>
            </div>
          ))}
        </div>
      </section>

      {/* =========================================================================
          8. SECTION 6: MEDICAL TREND ANALYSIS
      ========================================================================= */}
      <section
        id="trends"
        className="py-20 sm:py-28 bg-slate-100/60 dark:bg-[#060B17] border-y border-slate-200/80 dark:border-slate-800/80"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            {/* Left Column: Visual Trend Chart */}
            <div className="lg:col-span-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1222] p-6 shadow-lg">
              <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
                <div>
                  <span className="font-mono text-xs text-cyan-600 dark:text-cyan-400 font-semibold uppercase">
                    <UiText value={"LONGITUDINAL BIOMARKER TRAJECTORY"} /></span>
                  <h4 className="font-display text-sm font-bold text-slate-900 dark:text-white mt-0.5">
                    <UiText value={"Alanine Aminotransferase (ALT) Velocity"} /></h4>
                </div>
                <span className="px-2.5 py-1 rounded-full text-[10px] font-mono bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30">
                  <UiText value={"+20 U/L (SHIFT)"} /></span>
              </div>

              {/* Simulated Longitudinal Trend Graph */}
              <div className="mt-6 space-y-4">
                <div className="h-40 w-full relative flex items-end justify-between gap-3 pt-6 pb-2 px-4 border-b border-l border-slate-200 dark:border-slate-800">
                  {/* Optimal Reference Range Band */}
                  <div className="pointer-events-none absolute bottom-0 left-0 right-0 h-[65%] bg-emerald-500/5 dark:bg-emerald-500/10 border-t border-emerald-500/20 flex items-start px-2">
                    <span className="text-[9px] font-mono text-emerald-600 dark:text-emerald-400 uppercase">
                      <UiText value={"Optimal Reference Zone (7 - 56 U/L)"} /></span>
                  </div>

                  {/* Trend Data Points */}
                  {[
                    { date: 'Oct 2025', val: 34, height: '40%', status: 'optimal' },
                    { date: 'Jan 2026', val: 38, height: '46%', status: 'optimal' },
                    { date: 'Apr 2026', val: 38, height: '46%', status: 'optimal' },
                    { date: 'Oct 2026', val: 58, height: '74%', status: 'high' },
                  ].map((pt) => (
                    <div key={pt.date} className="relative z-10 flex flex-col items-center flex-1">
                      <span className="text-[10px] font-mono font-bold text-slate-800 dark:text-slate-200 mb-1">
                        <UiText value={pt.val} /> <UiText value={"U/L"} /></span>
                      <div
                        style={{ height: pt.height }}
                        className={`w-3.5 sm:w-4 rounded-t-md transition-all ${
                          pt.status === 'high'
                            ? 'bg-rose-500 shadow-[0_0_10px_#f43f5e]'
                            : 'bg-cyan-500'
                        }`}
                      />
                      <span className="text-[10px] font-mono text-slate-400 mt-2 whitespace-nowrap">
                        <UiText value={pt.date} />
                      </span>
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-3 gap-2 pt-2 text-center text-xs">
                  <div className="p-2 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                    <div className="text-[10px] text-slate-400"><UiText value={"Baseline"} /></div>
                    <div className="font-bold text-slate-800 dark:text-slate-200 font-mono"><UiText value={"38 U/L"} /></div>
                  </div>
                  <div className="p-2 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                    <div className="text-[10px] text-slate-400"><UiText value={"Current"} /></div>
                    <div className="font-bold text-rose-500 font-mono"><UiText value={"58 U/L"} /></div>
                  </div>
                  <div className="p-2 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                    <div className="text-[10px] text-slate-400"><UiText value={"6-Month Trend"} /></div>
                    <div className="font-bold text-amber-500 font-mono">+52.6%</div>
                  </div>
                </div>
              </div>
            </div>

            {/* Right Column: Trend Capabilities */}
            <div className="lg:col-span-6 space-y-5">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-cyan-500/30 bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 text-xs font-semibold uppercase tracking-wider font-mono">
                <UiText value={"Longitudinal Engine"} /></div>
              <h2 className="font-display text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight text-slate-900 dark:text-white leading-tight">
                <UiText value={"Contextual Trend Analysis Across Reports"} /></h2>
              <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
                <UiText value={"Health is dynamic. A single blood test is merely a static snapshot, but consecutive tests tell a longitudinal story. MedLens AI evaluates biomarker velocity over time."} /></p>

              <div className="space-y-3 pt-1">
                {[
                  {
                    title: 'Multi-Point Historical Stacking',
                    desc: 'Automatically connects chronological reports to establish your personal physiological baseline.',
                  },
                  {
                    title: 'Clinical Velocity Alerts',
                    desc: 'Highlights rapid percentage changes even when values linger near conventional reference boundaries.',
                  },
                  {
                    title: 'System Shift Summaries',
                    desc: 'Synthesizes organ-specific recovery or stress trends across cardiovascular, renal, and metabolic systems.',
                  },
                ].map((item) => (
                  <div key={item.title} className="flex items-start gap-3">
                    <div className="mt-1 p-1 rounded-md bg-cyan-500/15 border border-cyan-500/30 text-cyan-500 shrink-0">
                      <TrendingUp className="w-3.5 h-3.5" />
                    </div>
                    <div>
                      <h4 className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-slate-100">
                        <UiText value={item.title} />
                      </h4>
                      <p className="text-xs text-slate-600 dark:text-slate-400 leading-snug">
                        <UiText value={item.desc} />
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* =========================================================================
          9. SECTION 7: PRIVACY AND SECURITY INFORMATION
      ========================================================================= */}
      <section id="security" className="py-20 sm:py-28 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-3xl mx-auto space-y-3">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-cyan-500/30 bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 text-xs font-semibold uppercase tracking-wider font-mono">
            <UiText value={"Zero-Compromise Security"} /></div>
          <h2 className="font-display text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight text-slate-900 dark:text-white">
            <UiText value={"Privacy & Security Architecture"} /></h2>
          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400 leading-relaxed">
            <UiText value={"Medical information demands rigorous protection. MedLens AI is engineered on foundational privacy-by-design standards."} /></p>
        </div>

        <div className="mt-14 grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1222] p-6 shadow-xs">
            <div className="p-2.5 rounded-xl border border-cyan-500/30 bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 w-fit">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-white mt-4">
              <UiText value={"Zero-Knowledge Data Standards"} /></h3>
            <p className="mt-2 text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              <UiText value={"Your medical documents are processed ephemerally. MedLens AI never sells, licenses, or brokers health records to insurers, advertisers, or third-party data brokers."} /></p>
          </div>

          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1222] p-6 shadow-xs">
            <div className="p-2.5 rounded-xl border border-cyan-500/30 bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 w-fit">
              <Database className="w-5 h-5" />
            </div>
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-white mt-4">
              <UiText value={"Local Vault Sovereignty"} /></h3>
            <p className="mt-2 text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              <UiText value={"You maintain total data sovereignty. Delete individual reports, clear your entire report vault, or flush workspace caches at any time with a single click."} /></p>
          </div>

          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1222] p-6 shadow-xs">
            <div className="p-2.5 rounded-xl border border-cyan-500/30 bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 w-fit">
              <Lock className="w-5 h-5" />
            </div>
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-white mt-4">
              <UiText value={"Isolated Synthetic Sandbox"} /></h3>
            <p className="mt-2 text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              <UiText value={"Our public interactive demo runs in an isolated synthetic environment populated with simulated physiological data, ensuring real patient information is never exposed."} /></p>
          </div>
        </div>
      </section>

      {/* =========================================================================
          10. SECTION 8: FREQUENTLY ASKED QUESTIONS
      ========================================================================= */}
      <section
        id="about"
        className="py-20 sm:py-28 bg-slate-100/60 dark:bg-[#060B17] border-y border-slate-200/80 dark:border-slate-800/80"
      >
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center space-y-3">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-cyan-500/30 bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 text-xs font-semibold uppercase tracking-wider font-mono">
              <UiText value={"Common Questions"} /></div>
            <h2 className="font-display text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight text-slate-900 dark:text-white">
              <UiText value={"Frequently Asked Questions"} /></h2>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400">
              <UiText value={"Clear answers regarding our clinical AI reasoning, 3D atlas, and educational boundaries."} /></p>
          </div>

          <div className="mt-12 space-y-3">
            {[
              {
                q: 'How does MedLens AI interpret complex medical reports?',
                a: 'MedLens AI combines multimodal document extraction with Google Gemini 2.5 clinical reasoning. It parses laboratory PDF tables, normalizes measurement units against standard reference ranges, and organizes findings into 10 anatomical systems with plain-language explanations.',
              },
              {
                q: 'Is MedLens AI a diagnostic tool or substitute for a doctor?',
                a: 'No. MedLens AI is an educational and informational healthcare intelligence platform designed to empower patients with clearer comprehension prior to clinical consultations. It does not provide medical diagnoses, treatment plans, or clinical prescriptions. Always review medical results with a qualified physician.',
              },
              {
                q: 'How is my private medical information protected?',
                a: 'MedLens AI enforces a zero-knowledge data standard. Reports are parsed in transient memory pipelines. You maintain complete control over your local report vault and can permanently sanitize or delete all uploaded data at any time.',
              },
              {
                q: 'What types of laboratory reports produce the best results?',
                a: 'MedLens AI handles comprehensive metabolic panels (CMP), complete blood counts (CBC), lipid profiles, renal panels, hepatic function tests, thyroid panels (TSH/Free T4), iron studies, and inflammatory markers from major reference laboratories such as Quest, LabCorp, and hospital EHRs.',
              },
              {
                q: 'Where do the 3D anatomical models originate?',
                a: 'Our 3D human atlas is built directly on Z-Anatomy, an open-source anatomical project licensed under CC BY-SA 4.0, derived from BodyParts3D developed by the Database Center for Life Science (DBCLS, CC BY-SA 2.1 Japan). It incorporates over 1,600 verified anatomical meshes.',
              },
              {
                q: 'Can I export insights to discuss with my healthcare provider?',
                a: 'Yes. MedLens AI provides tailored physician discussion guides and question prompts specifically addressing flagged biomarkers to help facilitate informed, productive dialogue during your appointments.',
              },
            ].map((faq, index) => {
              const isOpen = openFaqIndex === index;
              return (
                <div
                  key={faq.q}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1222] overflow-hidden transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => setOpenFaqIndex(isOpen ? null : index)}
                    className="w-full py-4 px-5 text-left flex items-center justify-between gap-4 cursor-pointer focus:outline-none"
                  >
                    <span className="font-semibold text-xs sm:text-sm text-slate-900 dark:text-slate-100">
                      <UiText value={faq.q} />
                    </span>
                    <ChevronDown
                      className={`w-4 h-4 text-cyan-500 transition-transform duration-200 shrink-0 ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="px-5 pb-4 text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed border-t border-slate-100 dark:border-slate-800/80 pt-3">
                      <UiText value={faq.a} />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* =========================================================================
          11. SECTION 9: CALL-TO-ACTION SECTION
      ========================================================================= */}
      <section className="py-20 sm:py-28 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="relative rounded-3xl border border-cyan-500/40 bg-gradient-to-b from-slate-900 via-[#070D1C] to-[#040814] p-8 sm:p-12 lg:p-16 overflow-hidden text-center shadow-2xl">
          {/* Subtle Ambient Radial Glow */}
          <div className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-[500px] h-[300px] bg-cyan-500/20 blur-[100px] rounded-full" />

          <div className="relative z-10 max-w-2xl mx-auto space-y-4">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-cyan-500/30 bg-cyan-500/10 text-cyan-400 text-xs font-semibold font-mono">
              <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
              <span><UiText value={"Instant Synthetic Demonstration"} /></span>
            </div>

            <h2 className="font-display text-2xl sm:text-3xl md:text-4xl font-extrabold tracking-tight text-white leading-tight">
              <UiText value={"Ready to Understand Your Health in 3D?"} /></h2>

            <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
              <UiText value={"Experience the next generation of patient-centric laboratory intelligence. Explore our synthetic clinical demo or upload a medical report to begin."} /></p>

            <div className="pt-4 flex flex-col sm:flex-row items-center justify-center gap-3.5">
              <button
                type="button"
                onClick={onExploreDemo}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl text-sm font-semibold text-slate-950 bg-gradient-to-r from-cyan-400 to-cyan-500 hover:from-cyan-300 hover:to-cyan-400 shadow-lg shadow-cyan-500/25 transition-all cursor-pointer hover:scale-[1.02]"
              >
                <Play className="w-4 h-4 text-slate-950 fill-slate-950" />
                <span><UiText value={"Launch Synthetic Demo"} /></span>
              </button>

              <button
                type="button"
                onClick={onGetStarted}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl text-sm font-semibold text-white bg-white/10 hover:bg-white/15 border border-white/20 transition-all cursor-pointer"
              >
                <span><UiText value={"Upload Medical Report"} /></span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>

            <div className="pt-4 flex items-center justify-center gap-4 text-[11px] text-slate-400 font-mono">
              <span><UiText value={"Zero-Tracker Guarantee"} /></span>
              <span>·</span>
              <span><UiText value={"No Account Mandatory"} /></span>
              <span>·</span>
              <span><UiText value={"Synthetic Playground"} /></span>
            </div>
          </div>
        </div>
      </section>

      {/* =========================================================================
          12. SECTION 10: PROFESSIONAL FOOTER
      ========================================================================= */}
      <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#03060E] pt-14 pb-12 text-xs text-slate-500 dark:text-slate-400 transition-colors">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-8">
            {/* Brand Column */}
            <div className="lg:col-span-2 space-y-3">
              <div className="flex items-center gap-2">
                <div className="flex items-center justify-center w-7 h-7 rounded-lg bg-cyan-500 text-slate-950">
                  <Crosshair className="w-4 h-4" />
                </div>
                <span className="font-display text-base font-bold text-slate-900 dark:text-white">
                  <UiText value={"MedLens"} /><span className="text-cyan-500"><UiText value={"AI"} /></span>
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed max-w-sm">
                <UiText value={"Intelligent Medical Report Analyzer combining multimodal clinical reasoning with interactive 3D Z-Anatomy spatial exploration."} /></p>
              <div className="pt-2 text-[11px] font-mono text-cyan-600 dark:text-cyan-400">
                <UiText value={"PBR Medical Visualizer · Real Mesh Architecture"} /></div>
            </div>

            {/* Product Links */}
            <div className="space-y-2.5">
              <div className="font-semibold text-slate-900 dark:text-white uppercase tracking-wider text-[11px]">
                <UiText value={"Product"} /></div>
              <ul className="space-y-2 text-xs">
                <li>
                  <button
                    type="button"
                    onClick={() => scrollToSection('features')}
                    className="hover:text-cyan-500 cursor-pointer"
                  >
                    <UiText value={"Core Features"} /></button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => scrollToSection('how-it-works')}
                    className="hover:text-cyan-500 cursor-pointer"
                  >
                    <UiText value={"Workflow"} /></button>
                </li>
                <li>
                      </li>
                <li>
                  <button
                    type="button"
                    onClick={() => scrollToSection('trends')}
                    className="hover:text-cyan-500 cursor-pointer"
                  >
                    <UiText value={"Biomarker Trends"} /></button>
                </li>
              </ul>
            </div>

            {/* Privacy & Governance Links */}
            <div className="space-y-2.5">
              <div className="font-semibold text-slate-900 dark:text-white uppercase tracking-wider text-[11px]">
                <UiText value={"Governance"} /></div>
              <ul className="space-y-2 text-xs">
                <li>
                  <button
                    type="button"
                    onClick={() => scrollToSection('security')}
                    className="hover:text-cyan-500 cursor-pointer"
                  >
                    <UiText value={"Privacy Architecture"} /></button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => scrollToSection('about')}
                    className="hover:text-cyan-500 cursor-pointer"
                  >
                    <UiText value={"Non-Diagnostic Disclaimer"} /></button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={onExploreDemo}
                    className="hover:text-cyan-500 cursor-pointer"
                  >
                    <UiText value={"Synthetic Demo Sandbox"} /></button>
                </li>
              </ul>
            </div>

            {/* Medical References & Credits */}
            <div className="space-y-2.5">
              <div className="font-semibold text-slate-900 dark:text-white uppercase tracking-wider text-[11px]">
                <UiText value={"Anatomical Models"} /></div>
              <ul className="space-y-2 text-xs">
                <li>
                  <a
                    href="https://www.z-anatomy.com/"
                    target="_blank"
                    rel="noreferrer"
                    className="hover:text-cyan-500 inline-flex items-center gap-1"
                  >
                    <span><UiText value={"Z-Anatomy (CC BY-SA 4.0)"} /></span>
                    <ExternalLink className="w-2.5 h-2.5" />
                  </a>
                </li>
                <li>
                  <a
                    href="https://lifesciencedb.jp/bp3d/"
                    target="_blank"
                    rel="noreferrer"
                    className="hover:text-cyan-500 inline-flex items-center gap-1"
                  >
                    <span><UiText value={"BodyParts3D (DBCLS)"} /></span>
                    <ExternalLink className="w-2.5 h-2.5" />
                  </a>
                </li>
              </ul>
            </div>
          </div>

          {/* Mandatory Clinical Non-Diagnostic Disclaimer */}
          <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#070D1A] text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
            <div className="font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5 pb-1">
              <ShieldAlert className="w-3.5 h-3.5 text-cyan-500 shrink-0" />
              <span><UiText value={"General Healthcare Intelligence & Educational Disclaimer"} /></span>
            </div>
            <UiText value={"MedLens AI is an educational and informational clinical intelligence platform designed to assist users in understanding complex laboratory markers. MedLens AI does not provide medical diagnoses, treatment advice, or prescriptions. All insights are generated from standardized reference ranges and must be reviewed with a licensed healthcare provider before taking any medical action."} /></div>

          {/* Bottom Copyright & Synthetic Tag */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-4 border-t border-slate-200 dark:border-slate-800 text-[11px]">
            <div>
              <UiText value={"&copy;"} /><UiText value={new Date().getFullYear()} /> <UiText value={"MedLens AI. All rights reserved."} /></div>
            <div className="font-mono text-cyan-600 dark:text-cyan-400 text-[10px]">
              <UiText value={"SYNTHETIC DEMO ENVIRONMENT AVAILABLE"} /></div>
          </div>
        </div>
      </footer>

      {/* =========================================================================
          13. CLINICAL AUTHENTICATION / DEMO ACCESS MODAL
      ========================================================================= */}
      {signInModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="relative w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1222] p-6 shadow-2xl">
            <button
              type="button"
              onClick={() => setSignInModalOpen(false)}
              className="absolute top-4 right-4 text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="text-center space-y-1 pb-4 border-b border-slate-200 dark:border-slate-800">
              <div className="w-10 h-10 rounded-xl bg-cyan-500/15 border border-cyan-500/30 text-cyan-500 mx-auto flex items-center justify-center mb-2">
                <Crosshair className="w-5 h-5" />
              </div>
              <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                <UiText value={"Access MedLens AI"} /></h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                <UiText value={"Select your workstation role or continue with synthetic guest access."} /></p>
            </div>

            {/* Role Selection Tabs */}
            <div className="mt-4 grid grid-cols-3 gap-1.5 p-1 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              {[
                { id: 'guest', label: 'Synthetic Guest' },
                { id: 'clinician', label: 'Clinician' },
                { id: 'patient', label: 'Patient' },
              ].map((role) => (
                <button
                  key={role.id}
                  type="button"
                  onClick={() => setSignInRole(role.id as 'guest' | 'clinician' | 'patient')}
                  className={`py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                    signInRole === role.id
                      ? 'bg-white dark:bg-slate-800 text-cyan-600 dark:text-cyan-400 shadow-xs'
                      : 'text-slate-500 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  <UiText value={role.label} />
                </button>
              ))}
            </div>

            <form onSubmit={handleSignInSubmit} className="mt-4 space-y-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wide">
                  <UiText value={"Identifier or Email"} /></label>
                <input
                  type="text"
                  required
                  defaultValue={
                    signInRole === 'guest'
                      ? 'synthetic-demo-guest@medlens.ai'
                      : signInRole === 'clinician'
                        ? 'dr.review@medlens-clinic.org'
                        : 'patient.user@medlens.ai'
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#070C18] px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-cyan-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wide">
                  <UiText value={"Access Key / Workstation Passcode"} /></label>
                <input
                  type="password"
                  required
                  defaultValue="••••••••••••"
                  className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#070C18] px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-cyan-500"
                />
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  className="w-full py-2.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-semibold text-xs shadow-sm cursor-pointer transition-colors"
                >
                  <UiText value={"Enter MedLens AI Workstation"} /></button>
              </div>

              <div className="text-center pt-1 text-[11px] text-slate-500 dark:text-slate-400">
                <span><UiText value={"Instant access · Uses synthetic demonstration profile"} /></span>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
