import React, { useEffect, useState } from 'react';
import { Film, Pause, Play, Volume2, VolumeX, X } from 'lucide-react';
import { isDefaultStockPropertyImage } from '../lib/seedData';
import type { CinematicStoryboardShot, Property } from '../types/domain';

interface CinematicReelModalProps {
  property: Property;
  storyboard?: CinematicStoryboardShot[];
  onClose: () => void;
}

export function CinematicReelModal({
  property,
  storyboard,
  onClose,
}: CinematicReelModalProps) {
  const frames = [property.coverImage, ...(property.gallery || [])]
    .filter(
      (u): u is string =>
        typeof u === 'string' && u.trim().length > 0 && !isDefaultStockPropertyImage(u)
    )
    .map((u) => u.trim())
    .filter((u, idx, arr) => arr.indexOf(u) === idx);
  const [playing, setPlaying] = useState(true);
  const [frameIdx, setFrameIdx] = useState(0);
  const [voiceEnabled, setVoiceEnabled] = useState(false);

  const defaultShots: CinematicStoryboardShot[] = frames.map((_, i) => ({
    ordem: i + 1,
    cena: `Sequência Arquitetônica ${i + 1}`,
    movimentoCamera: i % 2 === 0 ? 'Slow Dolly In' : 'Panoramic Glide',
    duracaoSegundos: 5,
    narracao:
      i === 0
        ? `${property.title} — apresentação oficial por Celio Ribeiro.`
        : property.shortDescription || 'Integração luminosa e proporções contemporâneas.',
  }));

  const shots = storyboard && storyboard.length > 0 ? storyboard : defaultShots;
  const safeFrameCount = Math.max(1, frames.length);
  const activeShot = shots[frameIdx % Math.max(1, shots.length)];
  const activeImage = frames[frameIdx % safeFrameCount] || '';

  useEffect(() => {
    if (!playing || property.cinematicVideoUrl || frames.length <= 1) return;
    const ms = (activeShot?.duracaoSegundos || 5) * 1000;
    const timer = window.setTimeout(() => {
      setFrameIdx((prev) => (prev + 1) % frames.length);
    }, ms);
    return () => window.clearTimeout(timer);
  }, [playing, frameIdx, frames.length, activeShot, property.cinematicVideoUrl]);

  useEffect(() => {
    if (!voiceEnabled || !activeShot?.narracao || typeof window === 'undefined' || !('speechSynthesis' in window)) {
      return;
    }
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(activeShot.narracao);
    utter.lang = 'pt-BR';
    utter.rate = 0.96;
    window.speechSynthesis.speak(utter);
    return () => {
      window.speechSynthesis.cancel();
    };
  }, [voiceEnabled, frameIdx, activeShot]);

  return (
    <div className="fixed inset-0 z-50 bg-black text-white flex flex-col">
      <div className="flex items-center justify-between px-6 py-4 border-b border-white/10">
        <div className="flex items-center gap-3">
          <Film className="w-4 h-4 text-[#c7a36b]" />
          <span className="text-sm font-medium">
            AI Property Cinematic · {property.title}
          </span>
        </div>
        <button
          type="button"
          onClick={() => {
            if ('speechSynthesis' in window) window.speechSynthesis.cancel();
            onClose();
          }}
          className="inline-flex items-center gap-2 px-3.5 py-1.5 text-xs font-medium border border-white/20 hover:bg-white hover:text-black transition-colors whitespace-nowrap"
        >
          <X className="w-4 h-4" />
          Fechar
        </button>
      </div>

      <div className="relative flex-1 overflow-hidden flex items-center justify-center bg-black">
        {property.cinematicVideoUrl ? (
          <video
            src={property.cinematicVideoUrl}
            controls
            autoPlay
            className="w-full h-full object-contain"
          />
        ) : activeImage ? (
          <>
            <img
              key={`${activeImage}-${frameIdx}`}
              src={activeImage}
              alt={property.title}
              referrerPolicy="no-referrer"
              className={`w-full h-full object-cover transition-transform duration-[5000ms] ease-out ${
                playing
                  ? frameIdx % 2 === 0
                    ? 'scale-110 translate-x-2'
                    : 'scale-105 -translate-x-2'
                  : 'scale-100'
              }`}
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-black/40" />

            <div className="absolute bottom-24 left-1/2 -translate-x-1/2 w-[min(780px,90vw)] text-center px-4">
              <p className="text-xs tracking-wider text-[#c7a36b] mb-2">
                {activeShot?.cena} · {activeShot?.movimentoCamera}
              </p>
              <p className="font-display text-2xl sm:text-3xl text-white text-balance leading-snug">
                {activeShot?.narracao}
              </p>
            </div>
          </>
        ) : (
          <div className="text-center px-6">
            <p className="font-display text-3xl text-white">{property.title}</p>
            <p className="text-xs text-white/65 mt-2">
              Adicione fotos do imóvel no Painel Administrativo para gerar a sequência cinematográfica.
            </p>
          </div>
        )}
      </div>

      {!property.cinematicVideoUrl && (
        <div className="px-6 py-4 border-t border-white/10 bg-[#0b0d10] flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setPlaying((p) => !p)}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-white text-black hover:bg-white/90 transition-colors whitespace-nowrap"
            >
              {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              {playing ? 'Pausar Reel' : 'Reproduzir Reel'}
            </button>
            <button
              type="button"
              onClick={() => setVoiceEnabled((v) => !v)}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium border border-white/20 text-white hover:bg-white/10 transition-colors whitespace-nowrap"
            >
              {voiceEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
              {voiceEnabled ? 'Narração Ativa' : 'Ativar Narração'}
            </button>
          </div>

          <div className="flex items-center gap-2">
            {frames.map((_, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setFrameIdx(idx)}
                className={`px-3 py-1 text-xs tabular-nums border transition-colors ${
                  frameIdx === idx
                    ? 'bg-[#c7a36b] border-[#c7a36b] text-black font-medium'
                    : 'border-white/20 text-white/70 hover:text-white'
                }`}
              >
                0{idx + 1}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
