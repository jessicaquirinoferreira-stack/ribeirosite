import React, { useEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowRight,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Compass,
  Instagram,
  MapPin,
  MessageCircle,
  Play,
  Search,
} from 'lucide-react';
import { useTenant } from '../context/TenantContext';
import { PropertyCard, formatPropertyPrice } from '../components/PropertyCard';
import { LeadForm } from '../components/LeadForm';
import { INITIAL_TENANT_CONFIG, isDefaultStockPropertyImage } from '../lib/seedData';
import type { Property, PropertyPurpose, PropertyType } from '../types/domain';

gsap.registerPlugin(ScrollTrigger);

interface HeroSlide {
  url: string;
  title: string;
  location: string;
  slug: string;
}

interface HomePageProps {
  onNavigate: (path: string) => void;
  onOpenTour: (property: Property) => void;
  introActive?: boolean;
  onReplayIntro?: () => void;
}

const HERO_SLIDE_INTERVAL_MS = 5600;

export function HomePage({
  onNavigate,
  onOpenTour,
  introActive = false,
  onReplayIntro,
}: HomePageProps) {
  const {
    config,
    publishedProperties,
    publishedDevelopments,
    publishedTestimonials,
  } = useTenant();

  const [purposeFilter, setPurposeFilter] = useState<'Todos' | PropertyPurpose>('Todos');
  const [typeFilter, setTypeFilter] = useState<'Todos' | PropertyType>('Todos');
  const [searchTerm, setSearchTerm] = useState('');
  const [activeHeroIndex, setActiveHeroIndex] = useState(0);
  const [failedSlideUrls, setFailedSlideUrls] = useState<Record<string, true>>({});
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);

  const heroContainerRef = useRef<HTMLDivElement | null>(null);
  const heroBgRef = useRef<HTMLDivElement | null>(null);
  const sectionsRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setPrefersReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setPrefersReducedMotion(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  // Build deduplicated Hero slides strictly from registered property photos (never stock images)
  const heroSlides = useMemo<HeroSlide[]>(() => {
    const customProps = publishedProperties.filter((p) => !p.isDemoTemplate);
    const customHero = (config.heroMediaUrl || '').trim();
    const hasCustomHeroMedia =
      Boolean(customHero) &&
      !isDefaultStockPropertyImage(customHero) &&
      !failedSlideUrls[customHero];

    const seenUrls = new Set<string>();
    const slides: HeroSlide[] = [];

    if (customProps.length === 0 && hasCustomHeroMedia) {
      seenUrls.add(customHero);
      slides.push({
        url: customHero,
        title: config.commercialTitle,
        location: config.city || '',
        slug: '',
      });
    }

    const sourceProps = customProps.length > 0 ? customProps : publishedProperties;

    for (const prop of sourceProps) {
      const location = [prop.neighborhood, prop.city].filter(Boolean).join(' · ');
      const candidates = [prop.coverImage, ...(prop.gallery || [])].filter(
        (u): u is string =>
          typeof u === 'string' && u.trim().length > 0 && !isDefaultStockPropertyImage(u)
      );

      let addedForProp = 0;
      for (const rawUrl of candidates) {
        const url = rawUrl.trim();
        if (seenUrls.has(url) || failedSlideUrls[url]) continue;
        seenUrls.add(url);
        slides.push({
          url,
          title: prop.title,
          location,
          slug: prop.slug,
        });
        addedForProp += 1;
        if (addedForProp >= 4 || slides.length >= 16) break;
      }
      if (slides.length >= 16) break;
    }

    if (slides.length === 0 && hasCustomHeroMedia) {
      slides.push({
        url: customHero,
        title: config.commercialTitle,
        location: config.city || '',
        slug: '',
      });
    }

    return slides;
  }, [publishedProperties, failedSlideUrls, config.heroMediaUrl, config.commercialTitle, config.city]);

  const safeHeroIndex = activeHeroIndex % Math.max(heroSlides.length, 1);
  const currentHeroSlide = heroSlides[safeHeroIndex] || heroSlides[0];
  const isVideoHero = config.heroMediaType === 'video' && Boolean(config.heroMediaUrl);

  // Reset to first slide when registered property slide list changes
  useEffect(() => {
    setActiveHeroIndex(0);
  }, [heroSlides.length, heroSlides[0]?.url]);

  // Automatic cinematic slideshow through registered property photos
  useEffect(() => {
    if (introActive || isVideoHero || prefersReducedMotion || heroSlides.length <= 1) {
      return;
    }

    const timer = window.setInterval(() => {
      setActiveHeroIndex((prev) => (prev + 1) % heroSlides.length);
    }, HERO_SLIDE_INTERVAL_MS);

    return () => window.clearInterval(timer);
  }, [introActive, isVideoHero, prefersReducedMotion, heroSlides.length, safeHeroIndex]);

  const goToPrevSlide = () => {
    setActiveHeroIndex((prev) => (prev - 1 + heroSlides.length) % heroSlides.length);
  };

  const goToNextSlide = () => {
    setActiveHeroIndex((prev) => (prev + 1) % heroSlides.length);
  };

  // Hero entrance synchronized right after the 6s CinematicIntro lifts
  useEffect(() => {
    if (introActive) return;
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const ctx = gsap.context(() => {
      gsap.from('.hero-stagger', {
        y: 30,
        opacity: 0,
        duration: 1.0,
        stagger: 0.12,
        ease: 'power3.out',
        clearProps: 'transform,opacity',
      });

      if (heroBgRef.current) {
        gsap.fromTo(
          heroBgRef.current,
          { scale: 1.06 },
          { scale: 1.0, duration: 1.8, ease: 'power2.out', clearProps: 'transform' }
        );
      }
    }, heroContainerRef);

    return () => ctx.revert();
  }, [introActive]);

  // Subtle GPU mouse-depth parallax on Hero image wrapper
  useEffect(() => {
    const finePointer = window.matchMedia('(pointer: fine)').matches;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!finePointer || reduced) return;

    const container = heroContainerRef.current;
    const bg = heroBgRef.current;
    if (!container || !bg) return;

    const onMove = (e: MouseEvent) => {
      const rect = container.getBoundingClientRect();
      const nx = (e.clientX - rect.left) / rect.width - 0.5;
      const ny = (e.clientY - rect.top) / rect.height - 0.5;
      gsap.to(bg, {
        x: nx * -16,
        y: ny * -10,
        duration: 0.9,
        ease: 'power2.out',
        overwrite: 'auto',
      });
    };

    container.addEventListener('mousemove', onMove, { passive: true });
    return () => container.removeEventListener('mousemove', onMove);
  }, []);

  // ScrollTrigger scroll parallax & editorial curtain reveals
  useEffect(() => {
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const ctx = gsap.context(() => {
      if (heroBgRef.current && heroContainerRef.current) {
        gsap.to(heroBgRef.current, {
          yPercent: 14,
          ease: 'none',
          scrollTrigger: {
            trigger: heroContainerRef.current,
            start: 'top top',
            end: 'bottom top',
            scrub: true,
          },
        });
      }

      gsap.utils.toArray<HTMLElement>('.reveal-section').forEach((el) => {
        gsap.from(el, {
          y: 28,
          opacity: 0,
          duration: 0.85,
          ease: 'power3.out',
          clearProps: 'transform,opacity',
          scrollTrigger: {
            trigger: el,
            start: 'top 86%',
            once: true,
          },
        });
      });

      gsap.utils.toArray<HTMLElement>('.curtain-reveal').forEach((el) => {
        gsap.fromTo(
          el,
          { clipPath: 'inset(0 0 14% 0)', scale: 1.05, opacity: 0.85 },
          {
            clipPath: 'inset(0 0 0% 0)',
            scale: 1,
            opacity: 1,
            duration: 1.1,
            ease: 'power3.out',
            clearProps: 'clipPath,transform,opacity',
            scrollTrigger: {
              trigger: el,
              start: 'top 85%',
              once: true,
            },
          }
        );
      });
    }, sectionsRef);

    return () => ctx.revert();
  }, []);

  const filteredProperties = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return publishedProperties.filter((p) => {
      if (purposeFilter !== 'Todos' && p.purpose !== purposeFilter) return false;
      if (typeFilter !== 'Todos' && p.propertyType !== typeFilter) return false;
      if (q) {
        const hay = `${p.title} ${p.neighborhood} ${p.city} ${p.propertyType} ${p.shortDescription}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [publishedProperties, purposeFilter, typeFilter, searchTerm]);

  const launchProperties = useMemo(
    () => publishedProperties.filter((p) => p.isLaunch || p.purpose === 'Lançamento'),
    [publishedProperties]
  );

  const tourCandidate = publishedProperties.find((p) => p.virtualTourEnabled) || publishedProperties[0];

  const whatsappDigits = config.whatsapp.replace(/\D/g, '');
  const whatsappHref = whatsappDigits
    ? `https://wa.me/${whatsappDigits}?text=${encodeURIComponent(
        `Olá ${config.brokerName}, vim pelo site oficial e gostaria de atendimento.`
      )}`
    : '';

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div ref={sectionsRef}>
      {/* 1. Banner Principal Cinematográfico */}
      <section
        ref={heroContainerRef}
        className="relative min-h-[90vh] flex items-end overflow-hidden bg-[#0b0d10] text-white"
      >
        {isVideoHero ? (
          <video
            src={config.heroMediaUrl}
            autoPlay
            muted
            loop
            playsInline
            className="absolute inset-0 w-full h-full object-cover opacity-85"
          />
        ) : (
          <div
            ref={heroBgRef}
            className="absolute inset-0 w-full h-[112%] -top-[6%] will-change-transform bg-[#0b0d10]"
          >
            {currentHeroSlide ? (
              <AnimatePresence mode="sync" initial={false}>
                <motion.img
                  key={currentHeroSlide.url}
                  src={currentHeroSlide.url}
                  alt={currentHeroSlide.title || config.commercialTitle}
                  referrerPolicy="no-referrer"
                  onError={() => {
                    setFailedSlideUrls((prev) => ({
                      ...prev,
                      [currentHeroSlide.url]: true,
                    }));
                  }}
                  initial={
                    prefersReducedMotion
                      ? { opacity: 0 }
                      : { opacity: 0, scale: 1.09 }
                  }
                  animate={
                    prefersReducedMotion
                      ? { opacity: 1 }
                      : { opacity: 1, scale: 1.0 }
                  }
                  exit={
                    prefersReducedMotion
                      ? { opacity: 0 }
                      : { opacity: 0, scale: 1.02 }
                  }
                  transition={{
                    opacity: { duration: 1.35, ease: [0.22, 1, 0.36, 1] },
                    scale: { duration: 6.4, ease: 'easeOut' },
                  }}
                  className="absolute inset-0 w-full h-full object-cover will-change-transform"
                />
              </AnimatePresence>
            ) : (
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-[radial-gradient(circle_at_70%_28%,rgba(199,163,107,0.16),rgba(11,13,16,0.96)_62%)]"
              />
            )}
          </div>
        )}

        {/* Measured Contrast Scrim (>= 4.5:1 across all luminance frames) */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/92 via-black/48 to-black/32 pointer-events-none" />

        <div className="relative z-10 max-w-[1360px] w-full mx-auto px-6 py-16 sm:py-24 flex flex-col lg:flex-row lg:items-end justify-between gap-10">
          <div className="max-w-3xl space-y-6">
            <p className="hero-stagger text-xs sm:text-sm tracking-[0.22em] uppercase text-[#d4b283] font-medium">
              {config.commercialTitle} · {config.instagramHandle || '@ribeiro.corretorimoveis'}
            </p>

            <h1 className="hero-stagger font-display text-4xl sm:text-6xl lg:text-[4.25rem] font-medium tracking-tight leading-[1.04] text-white text-balance">
              {config.heroHeadline}
            </h1>

            <p className="hero-stagger text-base sm:text-lg text-white/85 max-w-2xl leading-relaxed">
              {config.heroSubheadline}
            </p>

            <div className="hero-stagger flex flex-wrap items-center gap-4 pt-2">
              <button
                type="button"
                onClick={() => scrollToSection('catalogo')}
                className="inline-flex items-center gap-2.5 px-7 py-3.5 text-sm font-medium bg-[var(--accent-color)] text-[var(--accent-contrast)] hover:opacity-95 transition-opacity whitespace-nowrap"
              >
                <Search className="w-4 h-4" />
                Buscar Imóveis
              </button>

              {whatsappHref ? (
                <a
                  href={whatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2.5 px-7 py-3.5 text-sm font-medium border border-white/35 bg-black/30 text-white hover:bg-white hover:text-[#141619] transition-colors whitespace-nowrap"
                >
                  <MessageCircle className="w-4 h-4" />
                  WhatsApp
                </a>
              ) : (
                <button
                  type="button"
                  onClick={() => scrollToSection('atendimento')}
                  className="inline-flex items-center gap-2.5 px-7 py-3.5 text-sm font-medium border border-white/35 bg-black/30 text-white hover:bg-white hover:text-[#141619] transition-colors whitespace-nowrap"
                >
                  <MessageCircle className="w-4 h-4" />
                  Atendimento Direto
                </button>
              )}
            </div>
          </div>

          <div className="hero-stagger self-start lg:self-end flex flex-col items-start lg:items-end gap-4 min-w-[220px]">
            {!isVideoHero && currentHeroSlide?.slug && (
              <button
                type="button"
                onClick={() => onNavigate(`/imovel/${currentHeroSlide.slug}`)}
                className="group text-left lg:text-right space-y-1 transition-colors"
              >
                <span className="block text-[11px] tracking-[0.2em] uppercase text-[#d4b283] font-medium tabular-nums">
                  {String(safeHeroIndex + 1).padStart(2, '0')} /{' '}
                  {String(heroSlides.length).padStart(2, '0')} · Em destaque
                </span>
                <span className="inline-flex items-center gap-1.5 text-sm font-medium text-white group-hover:text-[#d4b283] transition-colors">
                  <span>{currentHeroSlide.title}</span>
                  <ArrowUpRight className="w-3.5 h-3.5 opacity-80 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
                </span>
                {currentHeroSlide.location && (
                  <span className="block text-xs text-white/65">
                    {currentHeroSlide.location}
                  </span>
                )}
              </button>
            )}

            {!isVideoHero && heroSlides.length > 1 && (
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={goToPrevSlide}
                  aria-label="Foto anterior"
                  className="p-1.5 border border-white/25 text-white/80 hover:border-[#d4b283] hover:text-[#d4b283] transition-colors"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>

                <div className="flex items-center gap-1.5" role="tablist" aria-label="Fotos dos imóveis">
                  {heroSlides.map((slide, idx) => {
                    const isActive = idx === safeHeroIndex;
                    return (
                      <button
                        key={slide.url}
                        type="button"
                        onClick={() => setActiveHeroIndex(idx)}
                        aria-label={`Ver foto ${idx + 1}: ${slide.title}`}
                        aria-selected={isActive}
                        className={`h-[2px] transition-all duration-500 ${
                          isActive
                            ? 'w-7 bg-[#d4b283]'
                            : 'w-3 bg-white/30 hover:bg-white/65'
                        }`}
                      />
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={goToNextSlide}
                  aria-label="Próxima foto"
                  className="p-1.5 border border-white/25 text-white/80 hover:border-[#d4b283] hover:text-[#d4b283] transition-colors"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {onReplayIntro && (
              <button
                type="button"
                onClick={onReplayIntro}
                className="inline-flex items-center gap-2 text-xs tracking-[0.16em] uppercase text-white/75 hover:text-[#d4b283] transition-colors whitespace-nowrap"
              >
                <Play className="w-3.5 h-3.5" />
                Rever abertura (6s)
              </button>
            )}
          </div>
        </div>
      </section>

      {/* 2. Busca Rápida */}
      <section className="border-b border-[var(--border-hairline)] bg-[var(--bg-surface)]">
        <div className="max-w-[1360px] mx-auto px-6 py-6">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                Finalidade
              </label>
              <select
                value={purposeFilter}
                onChange={(e) => setPurposeFilter(e.target.value as 'Todos' | PropertyPurpose)}
                className="w-full px-3.5 py-2.5 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-color)]"
              >
                <option value="Todos">Todas as finalidades</option>
                <option value="Venda">Venda</option>
                <option value="Aluguel">Aluguel</option>
                <option value="Lançamento">Lançamento</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                Categoria
              </label>
              <select
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value as 'Todos' | PropertyType)}
                className="w-full px-3.5 py-2.5 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-color)]"
              >
                <option value="Todos">Todos os tipos</option>
                <option value="Casa">Casa</option>
                <option value="Apartamento">Apartamento</option>
                <option value="Cobertura">Cobertura</option>
                <option value="Terreno">Terreno</option>
                <option value="Comercial">Comercial</option>
                <option value="Empreendimento">Empreendimento</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                Buscar por característica ou região
              </label>
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Ex: piscina, cobertura, bairro..."
                className="w-full px-3.5 py-2.5 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-color)]"
              />
            </div>

            <button
              type="button"
              onClick={() => scrollToSection('catalogo')}
              className="w-full px-5 py-2.5 text-sm font-medium bg-[var(--text-primary)] text-[var(--bg-canvas)] hover:opacity-90 transition-opacity whitespace-nowrap"
            >
              Filtrar Acervo ({filteredProperties.length})
            </button>
          </div>
        </div>
      </section>

      {/* 3. Imóveis em Destaque & Catálogo */}
      <section id="catalogo" className="reveal-section max-w-[1360px] mx-auto px-6 py-20">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
          <div>
            <p className="text-xs font-medium text-[var(--accent-color)] mb-2">
              Curadoria Imobiliária
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-medium text-[var(--text-primary)] text-balance">
              Imóveis em Destaque
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 p-1 bg-[var(--bg-subtle)]">
            {(['Todos', 'Venda', 'Aluguel', 'Lançamento'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setPurposeFilter(tab)}
                className={`px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  purposeFilter === tab
                    ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>

        {/* Asymmetric Architectural Spotlight for primary featured residence */}
        {purposeFilter === 'Todos' &&
          typeFilter === 'Todos' &&
          !searchTerm.trim() &&
          filteredProperties.length > 0 && (
            <div className="mb-14 pb-14 border-b border-[var(--border-hairline)] grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
              <div
                onClick={() => onNavigate(`/imovel/${filteredProperties[0].slug}`)}
                data-cursor="explore"
                className="lg:col-span-7 aspect-[16/10] overflow-hidden bg-[var(--bg-subtle)] cursor-pointer group"
              >
                {(() => {
                  const spotlightPhoto = [
                    filteredProperties[0].coverImage,
                    ...(filteredProperties[0].gallery || []),
                  ].find((u) => u && !isDefaultStockPropertyImage(u));
                  return spotlightPhoto ? (
                    <img
                      src={spotlightPhoto}
                      alt={filteredProperties[0].title}
                      referrerPolicy="no-referrer"
                      className="curtain-reveal w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.03]"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center p-8 text-center bg-gradient-to-br from-[var(--bg-subtle)] to-[var(--bg-canvas)]">
                      <span className="font-display text-2xl text-[var(--text-secondary)]">
                        {filteredProperties[0].title}
                      </span>
                    </div>
                  );
                })()}
              </div>

              <div className="lg:col-span-5 flex flex-col justify-between py-2 space-y-6">
                <div className="space-y-4">
                  <div className="text-xs text-[var(--text-secondary)] tracking-wide">
                    Destaque Editorial · {filteredProperties[0].purpose} · {filteredProperties[0].propertyType}
                  </div>
                  <h3
                    onClick={() => onNavigate(`/imovel/${filteredProperties[0].slug}`)}
                    className="font-display text-3xl sm:text-4xl font-medium text-[var(--text-primary)] leading-[1.12] cursor-pointer hover:text-[var(--accent-color)] transition-colors text-balance"
                  >
                    {filteredProperties[0].title}
                  </h3>
                  <p className="text-sm sm:text-base text-[var(--text-secondary)] leading-relaxed">
                    {filteredProperties[0].shortDescription}
                  </p>
                </div>

                <div className="space-y-5">
                  <div className="grid grid-cols-3 gap-4 py-4 border-y border-[var(--border-hairline)] tabular-nums">
                    <div>
                      <span className="block text-xs text-[var(--text-secondary)]">Área</span>
                      <span className="text-sm font-medium text-[var(--text-primary)]">
                        {filteredProperties[0].areaSqm > 0
                          ? `${filteredProperties[0].areaSqm} m²`
                          : 'Sob consulta'}
                      </span>
                    </div>
                    <div>
                      <span className="block text-xs text-[var(--text-secondary)]">Suítes</span>
                      <span className="text-sm font-medium text-[var(--text-primary)]">
                        {filteredProperties[0].suites > 0
                          ? `${filteredProperties[0].suites} suítes`
                          : 'Consultivo'}
                      </span>
                    </div>
                    <div>
                      <span className="block text-xs text-[var(--text-secondary)]">Investimento</span>
                      <span className="text-sm font-medium text-[var(--text-primary)]">
                        {formatPropertyPrice(filteredProperties[0])}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={() => onNavigate(`/imovel/${filteredProperties[0].slug}`)}
                      className="inline-flex items-center gap-2 px-6 py-3 text-xs font-medium bg-[var(--text-primary)] text-[var(--bg-canvas)] hover:opacity-90 transition-opacity whitespace-nowrap"
                    >
                      Explorar Residência
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </button>

                    {filteredProperties[0].virtualTourEnabled && (
                      <button
                        type="button"
                        onClick={() => onOpenTour(filteredProperties[0])}
                        className="inline-flex items-center gap-2 px-5 py-3 text-xs font-medium border border-[var(--border-hairline)] text-[var(--text-primary)] hover:border-[var(--accent-color)] transition-colors whitespace-nowrap"
                      >
                        <Compass className="w-3.5 h-3.5 text-[var(--accent-color)]" />
                        Tour Virtual 3D
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

        {filteredProperties.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
            {filteredProperties.map((property) => (
              <PropertyCard
                key={property.id}
                property={property}
                onOpen={(slug) => onNavigate(`/imovel/${slug}`)}
                onOpenTour={onOpenTour}
              />
            ))}
          </div>
        ) : publishedProperties.length === 0 ? (
          <div className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-12 text-center">
            <h3 className="font-display text-2xl text-[var(--text-primary)] mb-2">
              Portfólio em atualização
            </h3>
            <p className="text-sm text-[var(--text-secondary)] mb-6">
              Os novos imóveis cadastrados e publicados pelo corretor aparecerão aqui com suas fotos oficiais.
            </p>
            <button
              type="button"
              onClick={() => scrollToSection('atendimento')}
              className="px-5 py-2.5 text-xs font-medium bg-[var(--accent-color)] text-[var(--accent-contrast)]"
            >
              Solicitar Atendimento Personalizado
            </button>
          </div>
        ) : (
          <div className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-12 text-center">
            <h3 className="font-display text-2xl text-[var(--text-primary)] mb-2">
              Nenhum imóvel encontrado com estes filtros
            </h3>
            <p className="text-sm text-[var(--text-secondary)] mb-6">
              Ajuste os critérios da busca rápida ou entre em contato para atendimento sob medida.
            </p>
            <button
              type="button"
              onClick={() => {
                setPurposeFilter('Todos');
                setTypeFilter('Todos');
                setSearchTerm('');
              }}
              className="px-5 py-2.5 text-xs font-medium bg-[var(--accent-color)] text-[var(--accent-contrast)]"
            >
              Limpar Filtros
            </button>
          </div>
        )}
      </section>

      {/* 4. Lançamentos (Exibido apenas quando existirem) */}
      {(publishedDevelopments.length > 0 || launchProperties.length > 0) && (
        <section className="reveal-section border-y border-[var(--border-hairline)] bg-[var(--bg-surface)]">
          <div className="max-w-[1360px] mx-auto px-6 py-20">
            <div className="flex items-end justify-between gap-6 mb-10">
              <div>
                <p className="text-xs font-medium text-[var(--accent-color)] mb-2">
                  Oportunidades em Desenvolvimento
                </p>
                <h2 className="font-display text-3xl sm:text-4xl font-medium text-[var(--text-primary)]">
                  Lançamentos Selecionados
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('/empreendimentos')}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-primary)] hover:text-[var(--accent-color)] transition-colors whitespace-nowrap"
              >
                Ver todos
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {publishedDevelopments.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                {publishedDevelopments.map((dev) => (
                  <div
                    key={dev.id}
                    onClick={() => onNavigate('/empreendimentos')}
                    className="border border-[var(--border-hairline)] bg-[var(--bg-canvas)] overflow-hidden cursor-pointer group"
                  >
                    {dev.heroImage && !isDefaultStockPropertyImage(dev.heroImage) && (
                      <div className="aspect-[16/9] overflow-hidden">
                        <img
                          src={dev.heroImage}
                          alt={dev.name}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
                        />
                      </div>
                    )}
                    <div className="p-6">
                      <div className="text-xs text-[var(--text-secondary)] mb-2">
                        {dev.stage}
                        {dev.deliveryForecast ? ` · Previsão ${dev.deliveryForecast}` : ''}
                      </div>
                      <h3 className="font-display text-2xl font-medium text-[var(--text-primary)]">
                        {dev.name}
                      </h3>
                      <p className="text-sm text-[var(--text-secondary)] mt-2 line-clamp-2">
                        {dev.description}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {launchProperties.length > 0 && (
              <div
                className={`grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7 ${
                  publishedDevelopments.length > 0 ? 'mt-8' : ''
                }`}
              >
                {launchProperties.map((property) => (
                  <PropertyCard
                    key={property.id}
                    property={property}
                    onOpen={(slug) => onNavigate(`/imovel/${slug}`)}
                    onOpenTour={onOpenTour}
                  />
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      {/* 5. Tour Virtual 3D Destaque */}
      {tourCandidate && (
        <section
          id="tour-destaque"
          className="reveal-section bg-[#0b0d10] text-white border-y border-white/10"
        >
          <div className="max-w-[1360px] mx-auto px-6 py-20 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-5 space-y-5">
              <p className="text-xs tracking-widest text-[#c7a36b] font-medium">
                Exploração Imersiva 3D & 360°
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-medium text-white text-balance">
                Visite cada ambiente com profundidade espacial antes da visita presencial
              </h2>
              <p className="text-sm text-white/75 leading-relaxed">
                Alterne entre navegação panorâmica 360° e maquete arquitetônica 3D interativa com guia inteligente por ambiente.
              </p>
              <button
                type="button"
                onClick={() => onOpenTour(tourCandidate)}
                className="inline-flex items-center gap-2.5 px-6 py-3 text-xs font-medium bg-[#c7a36b] text-[#0b0d10] hover:opacity-95 transition-opacity whitespace-nowrap"
              >
                <Compass className="w-4 h-4" />
                Iniciar Visita Virtual 3D
              </button>
            </div>

            <div className="lg:col-span-7">
              <div
                onClick={() => onOpenTour(tourCandidate)}
                data-cursor="tour"
                className="relative aspect-[16/9] overflow-hidden border border-white/15 cursor-pointer group bg-[#12151b]"
              >
                {(() => {
                  const tourPreviewUrl = [
                    tourCandidate.coverImage,
                    ...(tourCandidate.gallery || []),
                  ].find((u) => u && !isDefaultStockPropertyImage(u));
                  return tourPreviewUrl ? (
                    <img
                      src={tourPreviewUrl}
                      alt={`Tour Virtual 3D — ${tourCandidate.title}`}
                      referrerPolicy="no-referrer"
                      className="curtain-reveal w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-700"
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center bg-[radial-gradient(circle_at_center,rgba(199,163,107,0.18),rgba(11,13,16,0.96)_70%)]">
                      <Compass className="w-10 h-10 text-[#c7a36b] mb-3 opacity-85" />
                      <span className="font-display text-2xl text-white">
                        {tourCandidate.title}
                      </span>
                    </div>
                  );
                })()}
                <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent flex items-end p-6">
                  <div className="flex items-center justify-between w-full">
                    <span className="text-sm font-medium text-white">
                      {tourCandidate.title}
                    </span>
                    <span className="text-xs text-[#c7a36b] whitespace-nowrap">
                      Abrir Tour Interativo →
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* 6. Sobre o Corretor (Celio Ribeiro) */}
      <section className="reveal-section max-w-[1360px] mx-auto px-6 py-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-5">
            <div className="flex items-center justify-center">
              <img
                src={config.brokerPhotoUrl?.trim() || INITIAL_TENANT_CONFIG.brokerPhotoUrl}
                alt={config.commercialTitle}
                referrerPolicy="no-referrer"
                className="curtain-reveal w-full max-w-[440px] h-auto max-h-[580px] object-contain mx-auto block"
              />
            </div>
          </div>

          <div className="lg:col-span-7 flex flex-col justify-center space-y-6">
            <div>
              <p className="text-xs font-medium text-[var(--accent-color)] mb-2">
                Sobre o Corretor
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-medium text-[var(--text-primary)] text-balance">
                {config.commercialTitle}
              </h2>
            </div>

            <p className="text-base text-[var(--text-secondary)] leading-relaxed">
              {config.bio}
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-2 border-t border-[var(--border-hairline)]">
              <div>
                <p className="text-xs font-semibold text-[var(--text-secondary)] mb-1">
                  Canal Oficial
                </p>
                <a
                  href={config.instagramUrl || 'https://www.instagram.com/ribeiro.corretorimoveis/'}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-sm font-medium text-[var(--text-primary)] hover:text-[var(--accent-color)] transition-colors"
                >
                  Instagram {config.instagramHandle || '@ribeiro.corretorimoveis'}
                </a>
              </div>
              <div>
                <p className="text-xs font-semibold text-[var(--text-secondary)] mb-1">
                  Registro Profissional
                </p>
                <p className="text-sm text-[var(--text-primary)]">
                  {config.creci ? `CRECI ${config.creci}` : 'Configurável no Painel Administrativo'}
                </p>
              </div>
            </div>

            <div>
              <button
                type="button"
                onClick={() => onNavigate('/sobre')}
                className="inline-flex items-center gap-2 text-xs font-medium underline underline-offset-4 text-[var(--text-primary)] hover:text-[var(--accent-color)] transition-colors"
              >
                Conhecer atuação completa
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 7. Regiões Atendidas & Diferenciais */}
      <section className="reveal-section border-y border-[var(--border-hairline)] bg-[var(--bg-surface)]">
        <div className="max-w-[1360px] mx-auto px-6 py-20 grid grid-cols-1 lg:grid-cols-12 gap-12">
          {/* Diferenciais */}
          <div className="lg:col-span-7 space-y-6">
            <div>
              <p className="text-xs font-medium text-[var(--accent-color)] mb-2">
                Padrão de Atendimento
              </p>
              <h2 className="font-display text-3xl font-medium text-[var(--text-primary)]">
                Diferenciais da Consultoria
              </h2>
            </div>

            <div className="divide-y divide-[var(--border-hairline)] border-t border-[var(--border-hairline)]">
              {(config.differentials || []).map((item, idx) => (
                <div key={idx} className="py-5 flex items-baseline gap-5">
                  <span className="font-mono text-xs text-[var(--accent-color)] tabular-nums shrink-0">
                    0{idx + 1}.
                  </span>
                  <p className="text-sm sm:text-base text-[var(--text-primary)] leading-relaxed">
                    {item}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Regiões Atendidas */}
          <div className="lg:col-span-5 space-y-6">
            <div>
              <p className="text-xs font-medium text-[var(--accent-color)] mb-2">
                Cobertura Geográfica
              </p>
              <h2 className="font-display text-3xl font-medium text-[var(--text-primary)]">
                Regiões Atendidas
              </h2>
            </div>

            {config.regions.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {config.regions.map((region) => (
                  <div
                    key={region}
                    className="border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 py-3.5 flex items-center gap-2.5 text-sm text-[var(--text-primary)]"
                  >
                    <MapPin className="w-4 h-4 text-[var(--accent-color)] shrink-0" />
                    <span>{region}</span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-6 space-y-3">
                <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                  {config.city
                    ? `Atendimento principal em ${config.city}.`
                    : 'As cidades e bairros de atuação podem ser cadastrados diretamente no Painel Administrativo para exibição automática nesta seção.'}
                </p>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 8. Depoimentos Reais (Exibido apenas quando existirem) */}
      {publishedTestimonials.length > 0 && (
        <section className="reveal-section max-w-[1360px] mx-auto px-6 py-20">
          <div className="mb-10">
            <p className="text-xs font-medium text-[var(--accent-color)] mb-2">
              Avaliações Verificadas
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-medium text-[var(--text-primary)]">
              Depoimentos de Clientes
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-7">
            {publishedTestimonials.map((t) => (
              <blockquote
                key={t.id}
                className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-7 flex flex-col justify-between gap-6"
              >
                <p className="text-sm text-[var(--text-primary)] leading-relaxed">
                  “{t.quote}”
                </p>
                <footer className="text-xs text-[var(--text-secondary)]">
                  <strong className="block text-sm font-medium text-[var(--text-primary)]">
                    {t.authorName}
                  </strong>
                  {t.authorContext && <span>{t.authorContext}</span>}
                </footer>
              </blockquote>
            ))}
          </div>
        </section>
      )}

      {/* 9. Chamada para Atendimento */}
      <section id="atendimento" className="reveal-section max-w-[1360px] mx-auto px-6 py-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          <div className="lg:col-span-5 space-y-4">
            <p className="text-xs font-medium text-[var(--accent-color)]">
              Atendimento Personalizado
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-medium text-[var(--text-primary)] text-balance">
              Converse diretamente com {config.brokerName}
            </h2>
            <p className="text-sm sm:text-base text-[var(--text-secondary)] leading-relaxed">
              Solicite uma apresentação privada, agende uma visita presencial ou peça uma seleção personalizada de oportunidades alinhadas ao seu objetivo.
            </p>
          </div>

          <div className="lg:col-span-7">
            <LeadForm source="home-atendimento" />
          </div>
        </div>
      </section>
    </div>
  );
}
