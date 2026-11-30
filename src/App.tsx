/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useState } from 'react';
import Lenis from 'lenis';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { X } from 'lucide-react';
import { TenantProvider, useTenant } from './context/TenantContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { LeadForm } from './components/LeadForm';
import { VirtualTour3D } from './components/VirtualTour3D';
import { CinematicReelModal } from './components/CinematicReelModal';
import { CinematicIntro } from './components/CinematicIntro';
import { ArchitecturalCursor } from './components/ArchitecturalCursor';
import { FloatingSocialButtons } from './components/FloatingSocialButtons';
import { VirtualAssistantWidget } from './components/VirtualAssistantWidget';
import { HomePage } from './pages/HomePage';
import { PropertyDetailPage } from './pages/PropertyDetailPage';
import { AboutBrokerPage } from './pages/AboutBrokerPage';
import { DevelopmentsPage } from './pages/DevelopmentsPage';
import { LandingPageView } from './pages/LandingPageView';
import { AdminPage } from './pages/AdminPage';
import { isDefaultStockPropertyImage } from './lib/seedData';
import type { Property } from './types/domain';

gsap.registerPlugin(ScrollTrigger);

function AppRouter() {
  const { config, publishedProperties } = useTenant();
  const [route, setRoute] = useState<string>(() => {
    return window.location.pathname || '/';
  });
  const [showIntro, setShowIntro] = useState<boolean>(() => {
    const path = window.location.pathname || '/';
    return !path.startsWith('/admin');
  });
  const [introRunKey, setIntroRunKey] = useState(0);
  const [tourProperty, setTourProperty] = useState<Property | null>(null);
  const [cinematicProperty, setCinematicProperty] = useState<Property | null>(null);
  const [contactModalOpen, setContactModalOpen] = useState(false);

  // Sync browser back/forward navigation
  useEffect(() => {
    const onPopState = () => {
      setRoute(window.location.pathname || '/');
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Initialize Lenis smooth scroll synced with GSAP ScrollTrigger
  useEffect(() => {
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced || route.startsWith('/admin')) return;

    const lenis = new Lenis({
      duration: 1.1,
      smoothWheel: true,
    });

    lenis.on('scroll', ScrollTrigger.update);
    const tick = (time: number) => {
      lenis.raf(time * 1000);
    };
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);

    return () => {
      gsap.ticker.remove(tick);
      lenis.destroy();
    };
  }, [route]);

  const navigate = useCallback((target: string) => {
    const [pathPart, hashPart] = target.split('#');
    const cleanPath = pathPart || '/';
    if (window.location.pathname !== cleanPath) {
      window.history.pushState({}, '', cleanPath);
      setRoute(cleanPath);
    }
    if (hashPart) {
      window.setTimeout(() => {
        const el = document.getElementById(hashPart);
        if (el) el.scrollIntoView({ behavior: 'smooth' });
      }, 80);
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

  const handleReplayIntro = useCallback(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
    setIntroRunKey((k) => k + 1);
    setShowIntro(true);
  }, []);

  if (route === '/admin' || route.startsWith('/admin/')) {
    return <AdminPage onNavigate={navigate} />;
  }

  let content: React.ReactNode = null;
  if (route === '/' || route === '') {
    content = (
      <HomePage
        onNavigate={navigate}
        onOpenTour={(prop) => setTourProperty(prop)}
        introActive={showIntro}
        onReplayIntro={handleReplayIntro}
      />
    );
  } else if (route.startsWith('/imovel/')) {
    const slug = route.replace('/imovel/', '').replace(/\/$/, '');
    content = (
      <PropertyDetailPage
        slug={slug}
        onNavigate={navigate}
        onOpenTour={(prop) => setTourProperty(prop)}
        onOpenCinematic={(prop) => setCinematicProperty(prop)}
      />
    );
  } else if (route === '/sobre') {
    content = <AboutBrokerPage onNavigate={navigate} />;
  } else if (route === '/empreendimentos') {
    content = (
      <DevelopmentsPage
        onNavigate={navigate}
        onOpenTour={(prop) => setTourProperty(prop)}
      />
    );
  } else if (route.startsWith('/lp/')) {
    const slug = route.replace('/lp/', '').replace(/\/$/, '');
    content = <LandingPageView slug={slug} onNavigate={navigate} />;
  } else {
    content = (
      <HomePage
        onNavigate={navigate}
        onOpenTour={(prop) => setTourProperty(prop)}
        introActive={showIntro}
        onReplayIntro={handleReplayIntro}
      />
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {showIntro && (
        <CinematicIntro
          key={introRunKey}
          brokerName={config.brokerName}
          commercialSubtitle={config.tagline || 'Corretor de Imóveis oficial'}
          instagramHandle={config.instagramHandle || '@ribeiro.corretorimoveis'}
          backdropImageUrl={
            publishedProperties
              .flatMap((p) => [p.coverImage, ...(p.gallery || [])])
              .find((u) => u && !isDefaultStockPropertyImage(u)) ||
            (config.heroMediaUrl && !isDefaultStockPropertyImage(config.heroMediaUrl)
              ? config.heroMediaUrl
              : '')
          }
          onComplete={() => setShowIntro(false)}
        />
      )}

      <ArchitecturalCursor />

      <Navbar
        currentPath={route}
        onNavigate={navigate}
        onOpenContact={() => setContactModalOpen(true)}
      />

      <main className="flex-1">{content}</main>

      <Footer onNavigate={navigate} onReplayIntro={handleReplayIntro} />

      {!showIntro && !tourProperty && !cinematicProperty && (
        <>
          <VirtualAssistantWidget
            onOpenContact={() => setContactModalOpen(true)}
            onNavigate={navigate}
          />
          <FloatingSocialButtons onOpenContact={() => setContactModalOpen(true)} />
        </>
      )}

      {tourProperty && (
        <VirtualTour3D
          property={tourProperty}
          onClose={() => setTourProperty(null)}
        />
      )}

      {cinematicProperty && (
        <CinematicReelModal
          property={cinematicProperty}
          onClose={() => setCinematicProperty(null)}
        />
      )}

      {contactModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="w-full max-w-lg relative bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-6">
            <button
              type="button"
              onClick={() => setContactModalOpen(false)}
              aria-label="Fechar atendimento"
              className="absolute top-4 right-4 p-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              <X className="w-5 h-5" />
            </button>
            <h3 className="font-display text-2xl font-medium mb-4">
              Solicitar Atendimento
            </h3>
            <LeadForm source="modal-header" compact />
          </div>
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <TenantProvider>
        <AppRouter />
      </TenantProvider>
    </ErrorBoundary>
  );
}
