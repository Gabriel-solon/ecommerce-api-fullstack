import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const adminPasswordHash = await bcrypt.hash('Admin@123456', 10);
  const staffPasswordHash = await bcrypt.hash('Staff@123456', 10);
  const customerPasswordHash = await bcrypt.hash('Customer@123', 10);

  const admin = await prisma.user.upsert({
    where: { email: 'admin@ecommerce.local' },
    update: {},
    create: {
      name: 'Administrador Geral',
      email: 'admin@ecommerce.local',
      passwordHash: adminPasswordHash,
      role: 'ADMIN',
      phone: '11999990001',
      cart: { create: {} },
    },
  });

  await prisma.user.upsert({
    where: { email: 'staff@ecommerce.local' },
    update: {},
    create: {
      name: 'Operador de Estoque',
      email: 'staff@ecommerce.local',
      passwordHash: staffPasswordHash,
      role: 'STAFF',
      phone: '11999990002',
      cart: { create: {} },
    },
  });

  const customer = await prisma.user.upsert({
    where: { email: 'cliente@ecommerce.local' },
    update: {},
    create: {
      name: 'Cliente Exemplo',
      email: 'cliente@ecommerce.local',
      passwordHash: customerPasswordHash,
      role: 'CUSTOMER',
      cpfCnpj: '12345678909',
      phone: '11988887777',
      cart: { create: {} },
      addresses: {
        create: {
          label: 'Casa',
          street: 'Av. Paulista',
          number: '1000',
          complement: 'Apto 42',
          district: 'Bela Vista',
          city: 'São Paulo',
          state: 'SP',
          zipCode: '01310-100',
          country: 'BR',
          isDefault: true,
        },
      },
    },
  });

  const electronics = await prisma.category.upsert({
    where: { slug: 'eletronicos' },
    update: {},
    create: {
      name: 'Eletrônicos',
      slug: 'eletronicos',
      description: 'Dispositivos, periféricos e acessórios de tecnologia',
    },
  });

  const books = await prisma.category.upsert({
    where: { slug: 'livros' },
    update: {},
    create: {
      name: 'Livros',
      slug: 'livros',
      description: 'Livros técnicos, arquitetura de software e literatura',
    },
  });

  const office = await prisma.category.upsert({
    where: { slug: 'casa-escritorio' },
    update: {},
    create: {
      name: 'Casa & Escritório',
      slug: 'casa-escritorio',
      description: 'Ergonomia, iluminação e organização para home office',
    },
  });

  const audioGames = await prisma.category.upsert({
    where: { slug: 'audio-games' },
    update: {},
    create: {
      name: 'Áudio & Games',
      slug: 'audio-games',
      description: 'Headsets, microfones, controles e equipamentos de áudio',
    },
  });

  const accessories = await prisma.category.upsert({
    where: { slug: 'moda-acessorios' },
    update: {},
    create: {
      name: 'Moda & Acessórios',
      slug: 'moda-acessorios',
      description: 'Mochilas, cases e itens para o dia a dia',
    },
  });

  const catalogProducts = [
    {
      sku: 'TECH-KEY-001',
      name: 'Teclado Mecânico RGB',
      slug: 'teclado-mecanico-rgb-tech-key-001',
      description: 'Teclado mecânico switch brown ABNT2 com iluminação RGB.',
      priceCents: 34990,
      stockQuantity: 25,
      minStockAlert: 5,
      categoryId: electronics.id,
    },
    {
      sku: 'TECH-MOU-002',
      name: 'Mouse Sem Fio Ergonômico',
      slug: 'mouse-sem-fio-ergonomico-tech-mou-002',
      description: 'Mouse óptico 4000 DPI recarregável via USB-C.',
      priceCents: 18990,
      stockQuantity: 40,
      minStockAlert: 8,
      categoryId: electronics.id,
    },
    {
      sku: 'TECH-MON-004',
      name: 'Monitor Ultrawide 29" IPS',
      slug: 'monitor-ultrawide-29-ips-tech-mon-004',
      description: 'Monitor Full HD 2560x1080 75Hz com ajuste de altura e entrada USB-C.',
      priceCents: 139900,
      stockQuantity: 12,
      minStockAlert: 3,
      categoryId: electronics.id,
    },
    {
      sku: 'TECH-HUB-005',
      name: 'Hub USB-C 7 em 1 HDMI 4K',
      slug: 'hub-usb-c-7-em-1-hdmi-4k-tech-hub-005',
      description: 'Adaptador alumínio com HDMI 4K, Gigabit Ethernet, SD e Power Delivery 100W.',
      priceCents: 21900,
      stockQuantity: 30,
      minStockAlert: 6,
      categoryId: electronics.id,
    },
    {
      sku: 'TECH-SSD-006',
      name: 'SSD NVMe 1TB PCIe 4.0',
      slug: 'ssd-nvme-1tb-pcie-4-tech-ssd-006',
      description: 'Unidade de armazenamento M.2 com leitura de até 5000 MB/s.',
      priceCents: 48900,
      stockQuantity: 18,
      minStockAlert: 5,
      categoryId: electronics.id,
    },
    {
      sku: 'BOOK-TS-003',
      name: 'Arquitetura Limpa com TypeScript',
      slug: 'arquitetura-limpa-typescript-book-ts-003',
      description: 'Guia prático de APIs escaláveis, testes e domínio.',
      priceCents: 9900,
      stockQuantity: 4,
      minStockAlert: 5,
      categoryId: books.id,
    },
    {
      sku: 'BOOK-DD-007',
      name: 'Designing Data-Intensive Applications (Ed. PT)',
      slug: 'designing-data-intensive-applications-book-dd-007',
      description: 'Fundamentos de sistemas distribuídos, replicação, particionamento e consistência.',
      priceCents: 16500,
      stockQuantity: 15,
      minStockAlert: 4,
      categoryId: books.id,
    },
    {
      sku: 'BOOK-REF-008',
      name: 'Refatoração: Aperfeiçoando o Design de Códigos',
      slug: 'refatoracao-design-codigos-book-ref-008',
      description: 'Técnicas essenciais para melhorar legibilidade e manutenção de software.',
      priceCents: 12990,
      stockQuantity: 22,
      minStockAlert: 5,
      categoryId: books.id,
    },
    {
      sku: 'OFF-CHAIR-009',
      name: 'Cadeira Ergonômica Mesh Pro',
      slug: 'cadeira-ergonomica-mesh-pro-off-chair-009',
      description: 'Apoio lombar dinâmico, braços 3D e reclínio sincronizado até 135 graus.',
      priceCents: 124900,
      stockQuantity: 7,
      minStockAlert: 3,
      categoryId: office.id,
    },
    {
      sku: 'OFF-LAMP-010',
      name: 'Luminária Monitor Light Bar LED',
      slug: 'luminaria-monitor-light-bar-led-off-lamp-010',
      description: 'Barra de luz assimétrica sem reflexo na tela com controle de temperatura de cor.',
      priceCents: 24900,
      stockQuantity: 19,
      minStockAlert: 5,
      categoryId: office.id,
    },
    {
      sku: 'OFF-STAND-011',
      name: 'Suporte Articulado para Notebook Alumínio',
      slug: 'suporte-articulado-notebook-aluminio-off-stand-011',
      description: 'Base dobrável com regulagem de altura e ventilação passiva para notebooks até 17".',
      priceCents: 13900,
      stockQuantity: 35,
      minStockAlert: 7,
      categoryId: office.id,
    },
    {
      sku: 'AUD-HEAD-012',
      name: 'Headset Wireless Cancelamento de Ruído',
      slug: 'headset-wireless-anc-aud-head-012',
      description: 'Fone Bluetooth 5.3 com ANC híbrido, microfone removível e bateria de 45h.',
      priceCents: 59900,
      stockQuantity: 14,
      minStockAlert: 4,
      categoryId: audioGames.id,
    },
    {
      sku: 'AUD-MIC-013',
      name: 'Microfone Condensador USB Podcast',
      slug: 'microfone-condensador-usb-podcast-aud-mic-013',
      description: 'Captação cardioide 24-bit/96kHz com botão mute touch e tripé metálico.',
      priceCents: 32900,
      stockQuantity: 3,
      minStockAlert: 5,
      categoryId: audioGames.id,
    },
    {
      sku: 'ACC-BAG-014',
      name: 'Mochila Executiva Impermeável 15.6"',
      slug: 'mochila-executiva-impermeavel-acc-bag-014',
      description: 'Compartimento acolchoado para laptop, saída USB externa e tecido resistente à água.',
      priceCents: 26900,
      stockQuantity: 20,
      minStockAlert: 5,
      categoryId: accessories.id,
    },
    {
      sku: 'ACC-PAD-015',
      name: 'Desk Mat Couro Sintético 90x40cm',
      slug: 'desk-mat-couro-sintetico-acc-pad-015',
      description: 'Tapete de mesa impermeável dupla face para teclado, mouse e apoio de escrita.',
      priceCents: 8990,
      stockQuantity: 50,
      minStockAlert: 10,
      categoryId: accessories.id,
    },
  ];

  let createdCount = 0;
  for (const item of catalogProducts) {
    const existing = await prisma.product.findUnique({ where: { sku: item.sku } });
    if (!existing) {
      const created = await prisma.product.create({ data: item });
      await prisma.stockMovement.create({
        data: {
          productId: created.id,
          type: 'INBOUND',
          quantity: item.stockQuantity,
          previousStock: 0,
          newStock: item.stockQuantity,
          reason: 'Carga inicial da loja (seed)',
          performedById: admin.id,
        },
      });
      createdCount += 1;
    }
  }

  const totalProducts = await prisma.product.count();

  console.log('Seed completed:', {
    admin: admin.email,
    customer: customer.email,
    categories: [
      electronics.slug,
      books.slug,
      office.slug,
      audioGames.slug,
      accessories.slug,
    ],
    newlyCreatedProducts: createdCount,
    totalProductsInStore: totalProducts,
  });
}

main()
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
