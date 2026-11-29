import type {
  TenantSiteConfig,
  Property,
  Development,
  LandingPage,
  Testimonial,
} from '../types/domain';

export const DEFAULT_TENANT_ID = 'celio-ribeiro';

// Dados oficiais verificados do perfil @ribeiro.corretorimoveis.
// Campos de contato, CRECI, cidade específica e depoimentos permanecem em branco
// até que Celio Ribeiro os preencha diretamente no Painel Administrativo.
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
  heroMediaUrl: '/src/assets/images/hero_luxury_villa_1795883437882.jpg',
  heroMediaType: 'image',
  themePreset: 'luxo-contemporaneo',
  accentColor: '',
  darkModeDefault: false,
  ga4MeasurementId: '',
  gtmContainerId: '',
};

// Imóveis modelo de portfólio editorial — claramente marcados como modelo editável
// para que o corretor substitua, edite ou publique seu inventário real no Painel Admin.
export const INITIAL_PORTFOLIO_TEMPLATES: Property[] = [
  {
    id: 'modelo-residencia-horizonte',
    tenantId: DEFAULT_TENANT_ID,
    ownerUid: 'tenant-owner-celio-ribeiro',
    title: 'Residência Contemporânea em Concreto e Vidro (Modelo Editorial)',
    slug: 'residencia-contemporanea-concreto-vidro',
    purpose: 'Venda',
    propertyType: 'Casa',
    status: 'publicado',
    featured: true,
    isLaunch: false,
    isDemoTemplate: true,
    price: 0,
    priceOnRequest: true,
    areaSqm: 540,
    bedrooms: 4,
    suites: 4,
    bathrooms: 6,
    parkingSpaces: 4,
    neighborhood: 'Modelo Editável no Painel',
    city: 'Configurável no Admin',
    state: '',
    shortDescription:
      'Projeto arquitetônico com vãos livres, piscina de borda infinita e integração plena com paisagismo.',
    description:
      'Imóvel modelo de portfólio editorial preparado para demonstração da plataforma de Celio Ribeiro. Edite este cadastro no Painel Administrativo para inserir endereço real, valores, fotos reais do seu acervo e descrição gerada por Inteligência Artificial.',
    seoTitle: 'Residência Contemporânea | Celio Ribeiro Corretor de Imóveis',
    seoDescription:
      'Apresentação imobiliária com visita virtual 3D e galeria em alta definição por Celio Ribeiro.',
    coverImage: '/src/assets/images/hero_luxury_villa_1795883437882.jpg',
    gallery: [
      '/src/assets/images/hero_luxury_villa_1795883437882.jpg',
      '/src/assets/images/panoramic_interior_360_1795883439978.jpg',
      '/src/assets/images/kitchen_marble_atelier_1795883438531.jpg',
    ],
    virtualTourEnabled: true,
    cinematicVideoUrl: '',
    aiAnalysisSummary:
      'Composição arquitetônica equilibrada ao entardecer com excelente contraste entre iluminação interna quente e espelho d’água.',
  },
  {
    id: 'modelo-cobertura-travertino',
    tenantId: DEFAULT_TENANT_ID,
    ownerUid: 'tenant-owner-celio-ribeiro',
    title: 'Cobertura Pé-Direito Duplo em Travertino (Modelo Editorial)',
    slug: 'cobertura-pe-direito-duplo-travertino',
    purpose: 'Venda',
    propertyType: 'Cobertura',
    status: 'publicado',
    featured: true,
    isLaunch: false,
    isDemoTemplate: true,
    price: 0,
    priceOnRequest: true,
    areaSqm: 380,
    bedrooms: 3,
    suites: 3,
    bathrooms: 5,
    parkingSpaces: 3,
    neighborhood: 'Modelo Editável no Painel',
    city: 'Configurável no Admin',
    state: '',
    shortDescription:
      'Living monumental com iluminação natural abundante, mezanino envidraçado e acabamentos em pedra natural.',
    description:
      'Imóvel modelo de portfólio editorial para demonstração de cobertura alto padrão. Utilize o Painel Administrativo para substituir pelas fotos, metragem e valores reais de sua carteira.',
    seoTitle: 'Cobertura Pé-Direito Duplo | Celio Ribeiro Corretor de Imóveis',
    seoDescription:
      'Cobertura editorial com living de pé-direito duplo e tour virtual interativo.',
    coverImage: '/src/assets/images/penthouse_living_room_1795883438721.jpg',
    gallery: [
      '/src/assets/images/penthouse_living_room_1795883438721.jpg',
      '/src/assets/images/kitchen_marble_atelier_1795883438531.jpg',
      '/src/assets/images/panoramic_interior_360_1795883439978.jpg',
    ],
    virtualTourEnabled: true,
    cinematicVideoUrl: '',
    aiAnalysisSummary:
      'Luz natural dourada valorizando textura de mármore travertino e amplitude vertical do living.',
  },
  {
    id: 'modelo-casa-patio-jardim',
    tenantId: DEFAULT_TENANT_ID,
    ownerUid: 'tenant-owner-celio-ribeiro',
    title: 'Casa Pátio com Pergolado e Espelho d’Água (Modelo Editorial)',
    slug: 'casa-patio-pergolado-espelho-agua',
    purpose: 'Aluguel',
    propertyType: 'Casa',
    status: 'publicado',
    featured: true,
    isLaunch: false,
    isDemoTemplate: true,
    price: 0,
    priceOnRequest: true,
    areaSqm: 420,
    bedrooms: 4,
    suites: 4,
    bathrooms: 5,
    parkingSpaces: 4,
    neighborhood: 'Modelo Editável no Painel',
    city: 'Configurável no Admin',
    state: '',
    shortDescription:
      'Arquitetura térrea envolvida por pátio interno arborizado, pergolado em madeira nobre e ambientes integrados.',
    description:
      'Imóvel modelo de portfólio editorial para demonstração de locação ou venda residencial. Todas as informações podem ser atualizadas ou removidas pelo Painel Administrativo.',
    seoTitle: 'Casa Pátio Arquitetônica | Celio Ribeiro Corretor de Imóveis',
    seoDescription:
      'Casa térrea contemporânea com espelho d’água e integração paisagística.',
    coverImage: '/src/assets/images/garden_house_courtyard_1795883438213.jpg',
    gallery: [
      '/src/assets/images/garden_house_courtyard_1795883438213.jpg',
      '/src/assets/images/kitchen_marble_atelier_1795883438531.jpg',
    ],
    virtualTourEnabled: true,
    cinematicVideoUrl: '',
    aiAnalysisSummary:
      'Simetria refinada do espelho d’água com sombras lineares naturais criadas pelo pergolado.',
  },
];

export const INITIAL_DEVELOPMENTS: Development[] = [];
export const INITIAL_LANDING_PAGES: LandingPage[] = [];
export const INITIAL_TESTIMONIALS: Testimonial[] = [];
