# WEB_DESIGNER_SKILLS.md — Direção de Arte, Movimento & Arquitetura Visual

## 1. Identidade & Constituição Visual
- **Projeto Base**: `Celio Ribeiro | Corretor de Imóveis oficial` (`@ribeiro.corretorimoveis`).
- **Regra 60-30-10**:
  - **60% Canvas Neutro**: Calcário quente (`#f8f7f4`) no modo claro / Obsídio (`#0b0d10`) no modo escuro.
  - **30% Superfícies Estruturais**: Cartões brancos/ardósia com bordas hairline (`1px`) sem empilhamento de sombras.
  - **10% Destaque de Ação**: Bronze arquitetônico (`#8f6f42` / `#c7a36b`) ou cor customizada pelo corretor.
- **Zero-Pill Metadata**: Metadados imobiliários (finalidade, tipologia, área, suítes) utilizam tipografia limpa separada por `·`, sem cápsulas decorativas.

## 2. Sistema Tipográfico (Regra 2+1)
- **Display Editorial**: `Cormorant Garamond` / `Playfair Display` / `Plus Jakarta Sans` (conforme tema escolhido entre os 5 presets profissionais).
- **Corpo de Texto**: `DM Sans` / `Plus Jakarta Sans` (altura de linha `1.5–1.7`).
- **Dados Numéricos**: `JetBrains Mono` / `tabular-nums` em valores, metragens e painéis de métricas.

## 3. Coreografia Cinematográfica & Bibliotecas
- **GSAP + ScrollTrigger**: Parallax suave no banner principal e revelação progressiva por seção (`clearProps: 'transform,opacity'`).
- **Lenis Smooth Scroll**: Rolagem fluida sincronizada com `ScrollTrigger.update`, desativada automaticamente quando `prefers-reduced-motion: reduce` está ativo.
- **Three.js (WebGL)**:
  - Visita Virtual 360° panorâmica + Maquete Espacial 3D com `RoomEnvironment`, iluminação 3-pontos, `OrbitControls` com damping exponencial (`THREE.MathUtils.damp`) e detecção de GPU software (`isSoftwareGl`).
  - Dock de controle inferior recolhível para visualização espacial desobstruída.
- **Padrões de Referência**: Estruturas inspiradas em sistemas editoriais de alta arquitetura (Motion, GSAP, Three.js, React Bits, Magic UI, Aceternity UI e 21st.dev).
