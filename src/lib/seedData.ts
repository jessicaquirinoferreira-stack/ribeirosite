import type {
  TenantSiteConfig,
  Property,
  Development,
  LandingPage,
  Testimonial,
} from '../types/domain';

export const DEFAULT_TENANT_ID = 'celio-ribeiro';

const DEFAULT_STOCK_FILENAMES = [
  'hero_luxury_villa_1795883437882.jpg',
  'panoramic_interior_360_1795883439978.jpg',
  'kitchen_marble_atelier_1795883438531.jpg',
  'penthouse_living_room_1795883438721.jpg',
  'garden_house_courtyard_1795883438213.jpg',
];

export const DEFAULT_STOCK_PROPERTY_IMAGES = new Set<string>(
  DEFAULT_STOCK_FILENAMES.map((name) => `/src/assets/images/${name}`)
);

export function isDefaultStockPropertyImage(url?: string | null): boolean {
  if (!url) return false;
  const clean = url.trim().toLowerCase().split('?')[0].split('#')[0];
  if (!clean) return false;
  if (DEFAULT_STOCK_PROPERTY_IMAGES.has(clean)) return true;
  return DEFAULT_STOCK_FILENAMES.some((name) => clean.endsWith(`/${name}`) || clean === name);
}

// Dados oficiais verificados do perfil @ribeiro.corretorimoveis.
// Apenas imagens reais enviadas pelo corretor no Painel Administrativo são exibidas nos imóveis.
export const INITIAL_TENANT_CONFIG: TenantSiteConfig = {
  tenantId: DEFAULT_TENANT_ID,
  ownerUid: 'tenant-owner-celio-ribeiro',
  brokerName: 'Celio Ribeiro',
  commercialTitle: 'Celio Ribeiro | Corretor de Imóveis oficial',
  tagline: 'Corretor de Imóveis oficial',
  instagramHandle: '@ribeiro.corretorimoveis',
  instagramUrl: 'https://www.instagram.com/ribeiro.corretorimoveis/',
  creci: '',
  phone: '',
  whatsapp: '',
  email: '',
  city: '',
  address: '',
  regions: [],
  differentials: [
    'Atendimento consultivo personalizado do primeiro contato à assinatura em cartório.',
    'Curadoria arquitetônica de imóveis selecionados e apresentação visual cinematográfica.',
    'Visitas presenciais agendadas e exploração virtual interativa em 360° e 3D.',
    'Transparência documental, segurança jurídica e sigilo absoluto em cada negociação.',
  ],
  bio: 'Celio Ribeiro atua como Corretor de Imóveis oficial com foco em atendimento consultivo, transparência em todas as etapas da negociação e curadoria criteriosa de imóveis. Acompanhe atualizações e bastidores diretamente no Instagram oficial @ribeiro.corretorimoveis ou personalize este texto institucional completo pelo Painel Administrativo.',
  brokerPhotoUrl:
    'https://i.postimg.cc/7Y3yFcGw/Retrato-profissional-com-cracha-TOP-SUMMIT.png',
  logoUrl: '',
  heroHeadline: 'Celio Ribeiro · Corretor de Imóveis oficial',
  heroSubheadline:
    'Curadoria imobiliária, atendimento consultivo e apresentação cinematográfica pensada para decisões seguras e patrimônios duradouros.',
  heroMediaUrl: '',
  heroMediaType: 'image',
  themePreset: 'luxo-contemporaneo',
  accentColor: '',
  darkModeDefault: false,
  ga4MeasurementId: '',
  gtmContainerId: '',
};

export const INITIAL_PORTFOLIO_TEMPLATES: Property[] = [];
export const INITIAL_DEVELOPMENTS: Development[] = [];
export const INITIAL_LANDING_PAGES: LandingPage[] = [];
export const INITIAL_TESTIMONIALS: Testimonial[] = [];
