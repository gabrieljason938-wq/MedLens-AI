import { UiText, ui } from '../../i18n/UiText';
import React from 'react';
import { Crosshair } from 'lucide-react';
import { ElectricEnergyOverlay } from '../visuals/ElectricEnergyOverlay';
import '../public-facing.css';

/** Static heart artwork; authentication pages create no WebGL context. */
export const AuthVisual: React.FC = () => (
  <section className="auth-editorial" aria-label={ui("MedLens anatomical heart artwork")}>
    <div className="auth-editorial__brand"><span className="auth-editorial__mark"><Crosshair size={20} /></span><div><span className="auth-editorial__wordmark"><UiText value={"MedLens"} /><b><UiText value={"AI"} /></b></span><span className="auth-editorial__eyebrow"><UiText value={"HEALTHCARE INTELLIGENCE"} /></span></div></div>
    <div className="auth-editorial__intro">
      <p className="auth-editorial__kicker"><UiText value={"A clearer perspective"} /></p>
      <h2><UiText value={"Intelligence Within."} /><br /><span><UiText value={"Clarity Beyond."} /></span></h2>
      <p className="auth-editorial__description"><UiText value={"Explore the science behind your medical reports through AI-powered insights and realistic human anatomy."} /></p>
    </div>
    <figure className="auth-heart-artwork auth-heart-artwork--cyber">
      <div className="auth-heart-artwork__light" aria-hidden="true" />
      <img src="/images/auth-cyber-heart.png" srcSet="/images/auth-cyber-heart-640.webp 640w, /images/auth-cyber-heart.webp 1122w" sizes="(min-width: 1024px) 480px, 180px" width={1122} height={1402} loading="eager" fetchPriority="high" decoding="async" alt={ui("Supplied cyber medical illustration of a crimson anatomical heart with cyan illuminated vessels")} />
      <ElectricEnergyOverlay variant="heart" intensity={0.5} particleDensity={6} speed={0.9} />
    </figure>
    <div className="auth-editorial__footer"><span><UiText value={"Built around understanding."} /></span><span><UiText value={"Decorative medical illustration"} /></span></div>
  </section>
);
