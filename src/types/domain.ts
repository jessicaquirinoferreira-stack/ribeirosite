export type ThemePresetId =
  | 'luxo-contemporaneo'
  | 'minimalista-premium'
  | 'imobiliario-moderno'
  | 'elegancia-classica'
  | 'arquitetura-editorial';

export type PropertyPurpose = 'Venda' | 'Aluguel' | 'Lançamento';

export type PropertyType =
  | 'Casa'
  | 'Apartamento'
  | 'Cobertura'
  | 'Terreno'
  | 'Comercial'
  | 'Empreendimento';

export type PropertyStatus =
  | 'rascunho'
  | 'publicado'
  | 'reservado'
  | 'vendido'
  | 'arquivado';

export type LeadStatus =
  | 'novo'
  | 'em_atendimento'
  | 'agendado'
  | 'concluido'
  | 'arquivado';

export type CopyStyleTone =
  | 'Luxuoso'
  | 'Familiar'
  | 'Moderno'
  | 'Comercial'
  | 'Objetivo'
  | 'Persuasivo';

export interface TenantSiteConfig {
  tenantId: string;
  ownerUid: string;
  brokerName: string;
  commercialTitle: string;
  tagline: string;
  instagramHandle: string;
  instagramUrl: string;
  creci: string;
  phone: string;
  whatsapp: string;
  email: string;
  city: string;
  address: string;
  regions: string[];
  differentials: string[];
  bio: string;
  brokerPhotoUrl: string;
  logoUrl: string;
  heroHeadline: string;
  heroSubheadline: string;
  heroMediaUrl: string;
  heroMediaType: 'image' | 'video';
  themePreset: ThemePresetId;
  accentColor: string;
  darkModeDefault: boolean;
  ga4MeasurementId: string;
  gtmContainerId: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface Property {
  id: string;
  tenantId: string;
  ownerUid: string;
  title: string;
  slug: string;
  purpose: PropertyPurpose;
  propertyType: PropertyType;
  status: PropertyStatus;
  featured: boolean;
  isLaunch?: boolean;
  isDemoTemplate?: boolean;
  price: number;
  priceOnRequest: boolean;
  areaSqm: number;
  bedrooms: number;
  suites: number;
  bathrooms: number;
  parkingSpaces: number;
  neighborhood: string;
  city: string;
  state: string;
  shortDescription: string;
  description: string;
  seoTitle: string;
  seoDescription: string;
  coverImage: string;
  gallery: string[];
  virtualTourEnabled: boolean;
  cinematicVideoUrl: string;
  aiAnalysisSummary: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface Development {
  id: string;
  tenantId: string;
  ownerUid: string;
  name: string;
  slug: string;
  stage: 'Pré-lançamento' | 'Lançamento' | 'Em Obras' | 'Pronto';
  deliveryForecast: string;
  description: string;
  heroImage: string;
  gallery: string[];
  highlights: string[];
  published: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface LandingPage {
  id: string;
  tenantId: string;
  ownerUid: string;
  title: string;
  slug: string;
  headline: string;
  subheadline: string;
  ctaText: string;
  heroImage: string;
  propertyId: string;
  published: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface Testimonial {
  id: string;
  tenantId: string;
  ownerUid: string;
  authorName: string;
  authorContext: string;
  quote: string;
  published: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface Lead {
  id: string;
  tenantId: string;
  tenantOwnerUid: string;
  name: string;
  phone: string;
  email: string;
  message: string;
  source: string;
  propertyId: string;
  propertyTitle: string;
  status: LeadStatus;
  lgpdConsent: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface PhotoAnalysisResult {
  ambiente: string;
  qualidadeGeral: string;
  iluminacao: string;
  enquadramento: string;
  pontosFortes: string[];
  sugestoesMelhoria: string[];
  parametrosSugeridos: {
    brilho: number;
    contraste: number;
    saturacao: number;
    temperatura: number;
    nitidez: number;
  };
}

export interface GeneratedCopyResult {
  seoTitle: string;
  seoDescription: string;
  headline: string;
  shortDescription: string;
  fullDescription: string;
  highlights: string[];
}

export interface CinematicStoryboardShot {
  ordem: number;
  cena: string;
  movimentoCamera: string;
  duracaoSegundos: number;
  narracao: string;
}
