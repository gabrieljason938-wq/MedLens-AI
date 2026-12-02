import { UiText, ui } from '../../i18n/UiText';
import React from 'react';
import { ElectricEnergyOverlay } from '../visuals/ElectricEnergyOverlay';

/** User-supplied medical illustration with independently animated decoration. */
export const LandingHeroVisual: React.FC = () => (
  <figure className="hero-artwork hero-artwork--cyber" aria-label={ui("Decorative medical illustration")}>
    <div className="hero-artwork__light" aria-hidden="true" />
    <img
      className="hero-artwork__image"
      src="/images/hero-cyber-body.png"
      srcSet="/images/hero-cyber-body-640.webp 640w, /images/hero-cyber-body.webp 1122w"
      sizes="(min-width: 1280px) 640px, (min-width: 1024px) 50vw, (min-width: 640px) 560px, 94vw"
      width={1122} height={1402} loading="eager" fetchPriority="high" decoding="async"
      alt={ui("Supplied cyber medical illustration of a human body with illuminated organs and cyan vascular pathways")}
    />
    <ElectricEnergyOverlay variant="body" intensity={0.65} particleDensity={8} />
  </figure>
);
