import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Film,
  Image as ImageIcon,
  Sliders,
  Sparkles,
  Upload,
} from 'lucide-react';
import { useTenant } from '../../context/TenantContext';
import type {
  CinematicStoryboardShot,
  CopyStyleTone,
  GeneratedCopyResult,
  PhotoAnalysisResult,
  Property,
} from '../../types/domain';
import { CinematicReelModal } from '../CinematicReelModal';

const TONES: CopyStyleTone[] = [
  'Luxuoso',
  'Familiar',
  'Moderno',
  'Comercial',
  'Objetivo',
  'Persuasivo',
];

export function AdminAIStudio() {
  const { properties, saveProperty, adminToken, tenantId } = useTenant();

  const [selectedPropertyId, setSelectedPropertyId] = useState<string>(
    properties[0]?.id || ''
  );
  const selectedProperty: Property | undefined =
    properties.find((p) => p.id === selectedPropertyId) || properties[0];

  // Photo Analysis & Visual Enhancement
  const [selectedImage, setSelectedImage] = useState<string>(
    selectedProperty?.coverImage || ''
  );
  const [analyzingPhoto, setAnalyzingPhoto] = useState(false);
  const [photoAnalysis, setPhotoAnalysis] = useState<PhotoAnalysisResult | null>(null);
  const [brightness, setBrightness] = useState(100);
  const [contrast, setContrast] = useState(100);
  const [saturation, setSaturation] = useState(100);
  const [warmth, setWarmth] = useState(0);
  const [savingEnhanced, setSavingEnhanced] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // Commercial Copy Generator
  const [tone, setTone] = useState<CopyStyleTone>('Luxuoso');
  const [generatingCopy, setGeneratingCopy] = useState(false);
  const [generatedCopy, setGeneratedCopy] = useState<GeneratedCopyResult | null>(null);

  // AI Property Cinematic
  const [generatingStoryboard, setGeneratingStoryboard] = useState(false);
  const [storyboard, setStoryboard] = useState<CinematicStoryboardShot[]>([]);
  const [previewReelOpen, setPreviewReelOpen] = useState(false);

  const [statusMessage, setStatusMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    if (selectedProperty) {
      const gallery = selectedProperty.gallery || [];
      setSelectedImage(selectedProperty.coverImage || gallery[0] || '');
    }
  }, [selectedProperty?.id]);

  // Render live Canvas enhancement preview
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !selectedImage) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      canvas.width = 960;
      canvas.height = Math.round((img.height / img.width) * 960) || 640;
      const sepiaVal = warmth > 0 ? Math.min(25, warmth) : 0;
      ctx.filter = `brightness(${brightness}%) contrast(${contrast}%) saturate(${saturation}%) sepia(${sepiaVal}%)`;
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    };
    img.src = selectedImage;
  }, [selectedImage, brightness, contrast, saturation, warmth]);

  const handleAnalyzePhoto = async () => {
    if (!selectedImage) return;
    setErrorMessage('');
    setStatusMessage('');
    setAnalyzingPhoto(true);
    try {
      const resp = await fetch('/api/ai/analyze-photo', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          imageSource: selectedImage,
          propertyContext: selectedProperty?.title || 'Imóvel selecionado',
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Falha na análise de foto.');
      setPhotoAnalysis(data.analysis);
      const params = data.analysis?.parametrosSugeridos;
      if (params) {
        setBrightness(Math.round(params.brilho || 105));
        setContrast(Math.round(params.contraste || 108));
        setSaturation(Math.round(params.saturacao || 106));
        setWarmth(Math.round(params.temperatura || 4));
      }
      setStatusMessage(
        'Análise visual concluída. Parâmetros recomendados aplicados na prévia.'
      );
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Erro na análise.');
    } finally {
      setAnalyzingPhoto(false);
    }
  };

  const handleExportEnhancedToGallery = async () => {
    if (!canvasRef.current || !selectedProperty) return;
    setSavingEnhanced(true);
    setErrorMessage('');
    setStatusMessage('');
    try {
      let dataUrl: string;
      try {
        dataUrl = canvasRef.current.toDataURL('image/jpeg', 0.92);
      } catch {
        throw new Error(
          'Esta imagem externa bloqueia exportação direta no navegador. Faça upload da fotografia pelo painel para tratá-la com IA.'
        );
      }
      const resp = await fetch('/api/blob/upload', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          filename: `${selectedProperty.slug}-hdr`,
          contentType: 'image/jpeg',
          base64Data: dataUrl,
          tenantId,
        }),
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) throw new Error(data.error || 'Falha no upload da foto tratada.');

      const currentGallery = selectedProperty.gallery || [];
      await saveProperty({
        ...selectedProperty,
        coverImage: data.url,
        gallery: [data.url, ...currentGallery.filter((u) => u !== data.url)],
        aiAnalysisSummary: photoAnalysis
          ? `${photoAnalysis.ambiente}: ${photoAnalysis.iluminacao}`
          : selectedProperty.aiAnalysisSummary,
      });
      setSelectedImage(data.url);
      setStatusMessage('Versão tratada enviada com segurança e definida como capa do imóvel.');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Erro ao salvar imagem.');
    } finally {
      setSavingEnhanced(false);
    }
  };

  const handleGenerateCopy = async () => {
    if (!selectedProperty) return;
    setGeneratingCopy(true);
    setErrorMessage('');
    setStatusMessage('');
    try {
      const resp = await fetch('/api/ai/generate-description', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          property: {
            title: selectedProperty.title,
            purpose: selectedProperty.purpose,
            propertyType: selectedProperty.propertyType,
            areaSqm: selectedProperty.areaSqm,
            bedrooms: selectedProperty.bedrooms,
            suites: selectedProperty.suites,
            parkingSpaces: selectedProperty.parkingSpaces,
            neighborhood: selectedProperty.neighborhood,
            city: selectedProperty.city,
          },
          tone,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Falha ao gerar descrição.');
      setGeneratedCopy(data.copy);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Erro ao gerar texto.');
    } finally {
      setGeneratingCopy(false);
    }
  };

  const handleApplyCopyToProperty = async () => {
    if (!selectedProperty || !generatedCopy) return;
    await saveProperty({
      ...selectedProperty,
      shortDescription: generatedCopy.shortDescription,
      description: generatedCopy.fullDescription,
      seoTitle: generatedCopy.seoTitle,
      seoDescription: generatedCopy.seoDescription,
    });
    setStatusMessage('Descrição comercial e SEO aplicados ao cadastro do imóvel.');
  };

  const handleGenerateStoryboard = async () => {
    if (!selectedProperty) return;
    setGeneratingStoryboard(true);
    setErrorMessage('');
    try {
      const resp = await fetch('/api/ai/cinematic-storyboard', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          propertyTitle: selectedProperty.title,
          summary: selectedProperty.shortDescription || selectedProperty.description,
          imageCount: Math.max(3, (selectedProperty.gallery || []).length),
        }),
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Falha ao gerar roteiro.');
      setStoryboard(data.storyboard || []);
      setStatusMessage('Roteiro cinematográfico gerado. Pronto para pré-visualizar.');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Erro no storyboard.');
    } finally {
      setGeneratingStoryboard(false);
    }
  };

  if (properties.length === 0) {
    return (
      <div className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-8 text-sm text-[var(--text-secondary)]">
        Cadastre ao menos um imóvel na aba "Imóveis" para utilizar o Estúdio de Inteligência Artificial.
      </div>
    );
  }

  return (
    <div className="space-y-10">
      {/* Property Selector */}
      <div className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-medium text-[var(--text-primary)]">
            Estúdio de Inteligência Artificial Imobiliária
          </h2>
          <p className="text-xs text-[var(--text-secondary)] mt-1">
            Análise fotográfica, tratamento visual HDR, roteiros cinematográficos e copywriting comercial com revisão do corretor.
          </p>
        </div>

        <select
          value={selectedProperty?.id || ''}
          onChange={(e) => setSelectedPropertyId(e.target.value)}
          className="px-4 py-2.5 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[var(--text-primary)]"
        >
          {properties.map((p) => (
            <option key={p.id} value={p.id}>
              {p.title}
            </option>
          ))}
        </select>
      </div>

      {statusMessage && (
        <div className="border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-800 dark:text-emerald-300">
          {statusMessage}
        </div>
      )}
      {errorMessage && (
        <div className="border border-red-500/30 bg-red-500/10 px-4 py-3 text-xs text-red-700 dark:text-red-300">
          {errorMessage}
        </div>
      )}

      {/* 1. Análise & Melhoria Visual de Fotografias */}
      <section className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 sm:p-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <ImageIcon className="w-5 h-5 text-[var(--accent-color)]" />
            <h3 className="font-display text-2xl text-[var(--text-primary)]">
              Análise & Tratamento Visual de Fotografias
            </h3>
          </div>
          <button
            type="button"
            onClick={handleAnalyzePhoto}
            disabled={analyzingPhoto || !selectedImage}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-[var(--accent-color)] text-[var(--accent-contrast)] hover:opacity-90 disabled:opacity-50"
          >
            <Sparkles className="w-3.5 h-3.5" />
            {analyzingPhoto ? 'Analisando foto...' : 'Analisar Fotografia com IA'}
          </button>
        </div>

        {selectedProperty && (
          <div className="flex flex-wrap gap-2">
            {(selectedProperty.gallery || []).map((url, idx) => (
              <button
                key={`${url}-${idx}`}
                type="button"
                onClick={() => setSelectedImage(url)}
                className={`w-24 h-16 overflow-hidden border ${
                  selectedImage === url
                    ? 'border-[var(--accent-color)] ring-1 ring-[var(--accent-color)]'
                    : 'border-[var(--border-hairline)] opacity-70 hover:opacity-100'
                }`}
              >
                <img
                  src={url}
                  alt={`Foto ${idx + 1}`}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </button>
            ))}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-7 space-y-3">
            <p className="text-xs font-medium text-[var(--text-secondary)]">
              Prévia com Correção Luminosa (HDR / Balanço de Branco)
            </p>
            <canvas
              ref={canvasRef}
              className="w-full h-auto border border-[var(--border-hairline)] bg-[var(--bg-subtle)]"
            />
          </div>

          <div className="lg:col-span-5 space-y-5">
            <div className="space-y-3 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-5">
              <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
                <Sliders className="w-4 h-4 text-[var(--accent-color)]" />
                Ajustes Finos
              </div>

              <label className="block text-xs text-[var(--text-secondary)]">
                Brilho ({brightness}%)
                <input
                  type="range"
                  min={80}
                  max={135}
                  value={brightness}
                  onChange={(e) => setBrightness(Number(e.target.value))}
                  className="w-full accent-[var(--accent-color)]"
                />
              </label>

              <label className="block text-xs text-[var(--text-secondary)]">
                Contraste ({contrast}%)
                <input
                  type="range"
                  min={80}
                  max={135}
                  value={contrast}
                  onChange={(e) => setContrast(Number(e.target.value))}
                  className="w-full accent-[var(--accent-color)]"
                />
              </label>

              <label className="block text-xs text-[var(--text-secondary)]">
                Saturação ({saturation}%)
                <input
                  type="range"
                  min={80}
                  max={135}
                  value={saturation}
                  onChange={(e) => setSaturation(Number(e.target.value))}
                  className="w-full accent-[var(--accent-color)]"
                />
              </label>

              <label className="block text-xs text-[var(--text-secondary)]">
                Aquecimento ({warmth})
                <input
                  type="range"
                  min={0}
                  max={20}
                  value={warmth}
                  onChange={(e) => setWarmth(Number(e.target.value))}
                  className="w-full accent-[var(--accent-color)]"
                />
              </label>

              <button
                type="button"
                onClick={handleExportEnhancedToGallery}
                disabled={savingEnhanced}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 text-xs font-medium bg-[var(--text-primary)] text-[var(--bg-canvas)] hover:opacity-90 disabled:opacity-50"
              >
                <Upload className="w-3.5 h-3.5" />
                {savingEnhanced ? 'Salvando versão...' : 'Salvar Versão Tratada na Galeria'}
              </button>
            </div>

            {photoAnalysis && (
              <div className="border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-5 space-y-2 text-xs">
                <p className="font-semibold text-[var(--text-primary)]">
                  Diagnóstico: {photoAnalysis.ambiente}
                </p>
                <p className="text-[var(--text-secondary)]">
                  Iluminação: {photoAnalysis.iluminacao}
                </p>
                <p className="text-[var(--text-secondary)]">
                  Enquadramento: {photoAnalysis.enquadramento}
                </p>
                {photoAnalysis.sugestoesMelhoria?.length > 0 && (
                  <ul className="pt-2 border-t border-[var(--border-hairline)] space-y-1 text-[var(--text-secondary)]">
                    {photoAnalysis.sugestoesMelhoria.map((s, i) => (
                      <li key={i}>• {s}</li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 2. Gerador de Descrições Comerciais */}
      <section className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 sm:p-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h3 className="font-display text-2xl text-[var(--text-primary)]">
            Gerador de Descrições Comerciais & SEO
          </h3>

          <div className="flex flex-wrap items-center gap-2">
            {TONES.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTone(t)}
                className={`px-3 py-1.5 text-xs font-medium border transition-colors ${
                  tone === t
                    ? 'bg-[var(--accent-color)] border-[var(--accent-color)] text-[var(--accent-contrast)]'
                    : 'border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {t}
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={handleGenerateCopy}
          disabled={generatingCopy}
          className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-medium bg-[var(--accent-color)] text-[var(--accent-contrast)] hover:opacity-90 disabled:opacity-50"
        >
          <Sparkles className="w-3.5 h-3.5" />
          {generatingCopy ? 'Redigindo apresentação...' : `Gerar Texto no Estilo ${tone}`}
        </button>

        {generatedCopy && (
          <div className="border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-6 space-y-4">
            <div>
              <p className="text-xs text-[var(--text-secondary)]">Título SEO sugerido</p>
              <p className="text-sm font-medium text-[var(--text-primary)]">
                {generatedCopy.seoTitle}
              </p>
            </div>
            <div>
              <p className="text-xs text-[var(--text-secondary)]">Chamada editorial</p>
              <p className="font-display text-xl text-[var(--text-primary)]">
                {generatedCopy.headline}
              </p>
            </div>
            <div>
              <p className="text-xs text-[var(--text-secondary)]">Texto completo para revisão</p>
              <textarea
                rows={6}
                value={generatedCopy.fullDescription}
                onChange={(e) =>
                  setGeneratedCopy({ ...generatedCopy, fullDescription: e.target.value })
                }
                className="w-full mt-1 p-3 text-sm bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[var(--text-primary)]"
              />
            </div>
            <button
              type="button"
              onClick={handleApplyCopyToProperty}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-medium bg-[var(--text-primary)] text-[var(--bg-canvas)]"
            >
              <Check className="w-3.5 h-3.5" />
              Aprovar e Aplicar no Imóvel
            </button>
          </div>
        )}
      </section>

      {/* 3. AI Property Cinematic */}
      <section className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 sm:p-8 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <Film className="w-5 h-5 text-[var(--accent-color)]" />
            <div>
              <h3 className="font-display text-2xl text-[var(--text-primary)]">
                AI Property Cinematic
              </h3>
              <p className="text-xs text-[var(--text-secondary)]">
                Gere o storyboard cinematográfico com direção de câmera e reproduza a apresentação do imóvel.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={handleGenerateStoryboard}
              disabled={generatingStoryboard}
              className="px-4 py-2 text-xs font-medium bg-[var(--accent-color)] text-[var(--accent-contrast)] disabled:opacity-50"
            >
              {generatingStoryboard ? 'Gerando Roteiro...' : 'Gerar Storyboard com IA'}
            </button>
            <button
              type="button"
              onClick={() => setPreviewReelOpen(true)}
              className="px-4 py-2 text-xs font-medium border border-[var(--border-hairline)] text-[var(--text-primary)] hover:border-[var(--accent-color)]"
            >
              Reproduzir Reel Cinematográfico
            </button>
          </div>
        </div>

        {storyboard.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {storyboard.map((shot) => (
              <div
                key={shot.ordem}
                className="border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4 space-y-1.5"
              >
                <p className="text-xs font-medium text-[var(--accent-color)] tabular-nums">
                  Cena 0{shot.ordem} · {shot.movimentoCamera} · {shot.duracaoSegundos}s
                </p>
                <p className="text-sm font-medium text-[var(--text-primary)]">{shot.cena}</p>
                <p className="text-xs text-[var(--text-secondary)]">{shot.narracao}</p>
              </div>
            ))}
          </div>
        )}
      </section>

      {previewReelOpen && selectedProperty && (
        <CinematicReelModal
          property={selectedProperty}
          storyboard={storyboard}
          onClose={() => setPreviewReelOpen(false)}
        />
      )}
    </div>
  );
}
