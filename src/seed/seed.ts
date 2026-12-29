import { Types } from 'mongoose';
import { connectDatabase, disconnectDatabase } from '../config/db.js';
import { getAuth } from '../config/auth.js';
import { CategoryModel } from '../modules/category/category.model.js';
import { ListingModel, type ListingCondition, type ListingStatus } from '../modules/listing/listing.model.js';
import { NotificationModel } from '../modules/notification/notification.model.js';
import { OrderModel } from '../modules/order/order.model.js';
import { PaymentModel } from '../modules/payment/payment.model.js';
import { ReviewModel } from '../modules/review/review.model.js';
import { SellerApplicationModel } from '../modules/sellerApplication/sellerApplication.model.js';
import { UserModel, type SellerStatus, type UserRole } from '../modules/user/user.model.js';

interface SeedUserSpec {
  name: string;
  email: string;
  password: string;
  role: UserRole;
  sellerStatus: SellerStatus | null;
  profileImage: string;
  phone: string;
  address: string;
  businessName?: string;
  businessDescription?: string;
}

const SEED_USERS: SeedUserSpec[] = [
  {
    name: 'Tariqul Islam (Admin)',
    email: 'admin@bechedaw.com',
    password: 'Admin123!',
    role: 'admin',
    sellerStatus: null,
    profileImage: 'https://images.unsplash.com/photo-1560250097-0b93528c311a?w=400&q=80',
    phone: '+8801711000001',
    address: 'Gulshan-2, Dhaka, Bangladesh',
  },
  {
    name: 'Nusrat Jahan',
    email: 'buyer@bechedaw.com',
    password: 'Buyer123!',
    role: 'user',
    sellerStatus: null,
    profileImage: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=400&q=80',
    phone: '+8801711000002',
    address: 'House 14, Road 7, Dhanmondi, Dhaka',
  },
  {
    name: 'Rafiqul Hasan',
    email: 'seller@bechedaw.com',
    password: 'Seller123!',
    role: 'seller',
    sellerStatus: 'approved',
    profileImage: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=400&q=80',
    phone: '+8801711000003',
    address: 'Sector 7, Uttara, Dhaka',
    businessName: 'Dhaka Verified Pre-Owned',
    businessDescription:
      'Trusted Dhaka seller specializing in inspected smartphones, laptops, home gear, and community electronics.',
  },
  {
    name: 'Mahmudul Karim',
    email: 'seller2@bechedaw.com',
    password: 'Seller123!',
    role: 'seller',
    sellerStatus: 'approved',
    profileImage: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=400&q=80',
    phone: '+8801711000004',
    address: 'GEC Circle, Chattogram',
    businessName: 'Chattogram SecondLife Finds',
    businessDescription:
      'Quality pre-owned furniture, bicycles, cameras, and home appliances delivered across Bangladesh.',
  },
  {
    name: 'Sadia Afrin',
    email: 'pending.seller@bechedaw.com',
    password: 'Pending123!',
    role: 'seller',
    sellerStatus: 'pending',
    profileImage: 'https://images.unsplash.com/photo-1580489944761-15a19d654956?w=400&q=80',
    phone: '+8801711000005',
    address: 'Zindabazar, Sylhet',
    businessName: 'Sylhet Vintage Wardrobe',
    businessDescription:
      'Curated pre-owned ethnic wear, books, and handcrafted decor from Sylhet.',
  },
];

const SEED_CATEGORIES = [
  {
    name: 'Electronics',
    description: 'Pre-owned smartphones, laptops, tablets, audio gear, and cameras inspected by verified sellers.',
    image: 'https://images.unsplash.com/photo-1498049794561-7780e7231661?w=800&q=80',
    isActive: true,
  },
  {
    name: 'Furniture',
    description: 'Solid wood study desks, ergonomic chairs, bookshelves, and compact apartment furniture.',
    image: 'https://images.unsplash.com/photo-1555041469-a586c61ea9bc?w=800&q=80',
    isActive: true,
  },
  {
    name: 'Vehicles',
    description: 'Commuter bicycles, motorcycles, helmets, and well-maintained local rides.',
    image: 'https://images.unsplash.com/photo-1485965120184-e220f721d03e?w=800&q=80',
    isActive: true,
  },
  {
    name: 'Books',
    description: 'University textbooks, engineering references, novels, and competitive exam bundles.',
    image: 'https://images.unsplash.com/photo-1512820790803-83ca734da794?w=800&q=80',
    isActive: true,
  },
  {
    name: 'Fashion',
    description: 'Gently used jackets, sneakers, watches, backpacks, and timeless wardrobe pieces.',
    image: 'https://images.unsplash.com/photo-1489987707025-afc232f7ea0f?w=800&q=80',
    isActive: true,
  },
  {
    name: 'Home Appliances',
    description: 'Coffee makers, air fryers, microwaves, room coolers, and kitchen essentials.',
    image: 'https://images.unsplash.com/photo-1556911220-bff31c812dba?w=800&q=80',
    isActive: true,
  },
];

interface SeedListingSpec {
  title: string;
  description: string;
  images: string[];
  price: number;
  category: string;
  condition: ListingCondition;
  location: string;
  sellerEmail: string;
  status: ListingStatus;
  isFeatured: boolean;
  views: number;
  daysAgo: number;
}

const SEED_LISTINGS: SeedListingSpec[] = [
  {
    title: 'Apple iPhone 11 128GB (Black) — Battery 87%',
    description: 'Carefully used iPhone 11 128GB official variant in Dhaka. True Tone and Face ID work flawlessly. Includes original cable and Spigen matte case. Zero repair history.',
    images: ['https://images.unsplash.com/photo-1510557880182-3d4d3cba35a5?w=800&q=80'],
    price: 27500,
    category: 'Electronics',
    condition: 'used',
    location: 'Dhaka',
    sellerEmail: 'seller@bechedaw.com',
    status: 'approved',
    isFeatured: true,
    views: 184,
    daysAgo: 2,
  },
  {
    title: 'Apple iPhone SE (2022) 64GB — Mint Condition',
    description: 'Compact used iPhone SE 3rd Gen with A15 Bionic chip. Purchased 10 months ago, spotless screen with tempered glass applied from day one. Located in Dhanmondi, Dhaka.',
    images: ['https://images.unsplash.com/photo-1592750475338-74b7b21085ab?w=800&q=80'],
    price: 24000,
    category: 'Electronics',
    condition: 'like-new',
    location: 'Dhaka',
    sellerEmail: 'seller@bechedaw.com',
    status: 'approved',
    isFeatured: true,
    views: 142,
    daysAgo: 4,
  },
  {
    title: 'Lenovo ThinkPad T480 Core i5 8th Gen, 16GB RAM, 512GB SSD',
    description: 'Refurbished business-grade ThinkPad T480 with dual battery setup, backlit keyboard, and crisp 1080p IPS display. Ideal for CS students and developers.',
    images: ['https://images.unsplash.com/photo-1496181133206-80ce9b88a853?w=800&q=80'],
    price: 31500,
    category: 'Electronics',
    condition: 'refurbished',
    location: 'Dhaka',
    sellerEmail: 'seller@bechedaw.com',
    status: 'approved',
    isFeatured: true,
    views: 215,
    daysAgo: 5,
  },
  {
    title: 'Sony WH-1000XM4 Wireless Noise Cancelling Headphones',
    description: 'Like-new Sony XM4 headphones with original hard carry case, airplane adapter, and USB-C charging cable. Cushions are clean and battery lasts 28+ hours.',
    images: ['https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=800&q=80'],
    price: 18500,
    category: 'Electronics',
    condition: 'like-new',
    location: 'Chattogram',
    sellerEmail: 'seller2@bechedaw.com',
    status: 'approved',
    isFeatured: true,
    views: 163,
    daysAgo: 6,
  },
  {
    title: 'Canon EOS 200D DSLR Camera + 18-55mm Kit Lens',
    description: 'Low shutter count (~6,400) Canon 200D DSLR perfect for photography learners and content creators. Comes with camera bag, 64GB SD card, and original charger.',
    images: ['https://images.unsplash.com/photo-1516035069371-29a1b244cc32?w=800&q=80'],
    price: 38000,
    category: 'Electronics',
    condition: 'used',
    location: 'Chattogram',
    sellerEmail: 'seller2@bechedaw.com',
    status: 'approved',
    isFeatured: true,
    views: 129,
    daysAgo: 9,
  },
  {
    title: 'Keychron K2 V2 Mechanical Keyboard (Brown Switches)',
    description: 'Wireless Bluetooth 5.1 compact 75% mechanical keyboard with aluminum frame and white backlight. Gently used for 5 months in a smoke-free home office.',
    images: ['https://images.unsplash.com/photo-1587829741301-dc798b83add3?w=800&q=80'],
    price: 6800,
    category: 'Electronics',
    condition: 'like-new',
    location: 'Dhaka',
    sellerEmail: 'seller@bechedaw.com',
    status: 'approved',
    isFeatured: false,
    views: 97,
    daysAgo: 11,
  },
  {
    title: 'Solid Teak Wood Study Desk (4ft x 2ft) with Drawer',
    description: 'Handcrafted Segun wood study table with smooth matte lacquer finish and lockable side drawer. Sturdy, termite-treated, and fits a dual-monitor setup.',
    images: ['https://images.unsplash.com/photo-1518455027359-f3f8164ba6bd?w=800&q=80'],
    price: 11500,
    category: 'Furniture',
    condition: 'used',
    location: 'Dhaka',
    sellerEmail: 'seller@bechedaw.com',
    status: 'approved',
    isFeatured: true,
    views: 151,
    daysAgo: 7,
  },
  {
    title: 'Ergonomic High-Back Mesh Office Chair with Lumbar Support',
    description: 'Breathable black mesh office chair with adjustable armrests, tilt lock, and smooth rolling casters. Used for 8 months during remote work.',
    images: ['https://images.unsplash.com/photo-1580480055273-228ff5388ef8?w=800&q=80'],
    price: 8900,
    category: 'Furniture',
    condition: 'like-new',
    location: 'Dhaka',
    sellerEmail: 'seller@bechedaw.com',
    status: 'approved',
    isFeatured: true,
    views: 176,
    daysAgo: 8,
  },
  {
    title: 'Minimalist 5-Tier Wooden Bookshelf (Walnut Finish)',
    description: 'Modern open-frame bookshelf holding 120+ books cleanly. Easy to disassemble for transport. Pickup or courier across Chattogram and Dhaka.',
    images: ['https://images.unsplash.com/photo-1594620302200-9a762244a156?w=800&q=80'],
    price: 5400,
    category: 'Furniture',
    condition: 'used',
    location: 'Chattogram',
    sellerEmail: 'seller2@bechedaw.com',
    status: 'approved',
    isFeatured: false,
    views: 84,
    daysAgo: 14,
  },
  {
    title: 'Two-Seater Fabric Apartment Sofa — Warm Grey',
    description: 'Compact modern loveseat with removable washable cushion covers and solid wood legs. Clean, stain-free, ideal for studio apartments.',
    images: ['https://images.unsplash.com/photo-1555041469-a586c61ea9bc?w=800&q=80'],
    price: 16500,
    category: 'Furniture',
    condition: 'used',
    location: 'Sylhet',
    sellerEmail: 'seller2@bechedaw.com',
    status: 'approved',
    isFeatured: false,
    views: 72,
    daysAgo: 18,
  },
  {
    title: 'Phoenix Core 26-Inch 21-Speed Mountain Bicycle',
    description: 'Aluminum alloy frame MTB with Shimano 21-speed gears and front disc brakes. Fresh brake pads and serviced chain. Great for morning rides in Dhaka.',
    images: ['https://images.unsplash.com/photo-1485965120184-e220f721d03e?w=800&q=80'],
    price: 12800,
    category: 'Vehicles',
    condition: 'used',
    location: 'Dhaka',
    sellerEmail: 'seller@bechedaw.com',
    status: 'approved',
    isFeatured: true,
    views: 194,
    daysAgo: 3,
  },
  {
    title: 'Veloce Legion 30 Hybrid Commuter Bike (2024 Model)',
    description: 'Lightweight hybrid commuter bicycle ridden less than 300 km. Includes bottle cage, rechargeable LED front/rear lights, and combination lock.',
    images: ['https://images.unsplash.com/photo-1532298229144-0ec0c57515c7?w=800&q=80'],
    price: 19500,
    category: 'Vehicles',
    condition: 'like-new',
    location: 'Chattogram',
    sellerEmail: 'seller2@bechedaw.com',
    status: 'approved',
    isFeatured: false,
    views: 118,
    daysAgo: 10,
  },
  {
    title: 'MT Thunder 4 SV Full-Face Motorcycle Helmet (Size L)',
    description: 'ECE 22.06 certified helmet with internal sun visor and anti-scratch clear shield. Worn for 3 months, interior padding freshly sanitized.',
    images: ['https://images.unsplash.com/photo-1558981806-ec527fa84c39?w=800&q=80'],
    price: 7600,
    category: 'Vehicles',
    condition: 'like-new',
    location: 'Dhaka',
    sellerEmail: 'seller@bechedaw.com',
    status: 'approved',
    isFeatured: false,
    views: 68,
    daysAgo: 15,
  },
  {
    title: 'Computer Science Core Textbook Bundle (CLRS, Sipser, Tanenbaum)',
    description: 'Set of 4 clean CSE university textbooks with minimal pencil notes: Introduction to Algorithms, Theory of Computation, Operating Systems, and Computer Networks.',
    images: ['https://images.unsplash.com/photo-1512820790803-83ca734da794?w=800&q=80'],
    price: 2200,
    category: 'Books',
    condition: 'used',
    location: 'Dhaka',
    sellerEmail: 'seller@bechedaw.com',
    status: 'approved',
    isFeatured: false,
    views: 135,
    daysAgo: 12,
  },
  {
    title: 'IELTS Academic 14–19 Official Cambridge Practice Set (6 Books)',
    description: 'Complete set of 6 Cambridge IELTS Academic practice books without ink marks. Perfect for students preparing for 2026–2027 admissions.',
    images: ['https://images.unsplash.com/photo-1495446815901-a7297e633e8d?w=800&q=80'],
    price: 1650,
    category: 'Books',
    condition: 'like-new',
    location: 'Rajshahi',
    sellerEmail: 'seller2@bechedaw.com',
    status: 'approved',
    isFeatured: false,
    views: 91,
    daysAgo: 16,
  },
  {
    title: 'Humayun Ahmed Collector Hardcover Novel Box (8 Books)',
    description: 'Well-preserved hardcover editions of classic Bengali novels including Himu and Misir Ali favorites. Clean pages, stored inside glass cabinet.',
    images: ['https://images.unsplash.com/photo-1524995997946-a1c2e315a42f?w=800&q=80'],
    price: 2800,
    category: 'Books',
    condition: 'like-new',
    location: 'Sylhet',
    sellerEmail: 'seller2@bechedaw.com',
    status: 'approved',
    isFeatured: false,
    views: 64,
    daysAgo: 21,
  },
  {
    title: 'Casio G-Shock GA-2100 "CasiOak" Matte Black Watch',
    description: 'Authentic Casio G-Shock GA-2100-1A1 with tin box and warranty card. Minimal wear on strap, crystal completely scratch-free.',
    images: ['https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=800&q=80'],
    price: 9400,
    category: 'Fashion',
    condition: 'like-new',
    location: 'Dhaka',
    sellerEmail: 'seller@bechedaw.com',
    status: 'approved',
    isFeatured: false,
    views: 112,
    daysAgo: 13,
  },
  {
    title: 'Genuine Leather Laptop Messenger Bag (Fits 15.6" Laptop)',
    description: 'Full-grain brown cowhide leather bag crafted in Hazaribagh with padded laptop sleeve, brass buckles, and detachable shoulder strap.',
    images: ['https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=800&q=80'],
    price: 3900,
    category: 'Fashion',
    condition: 'new',
    location: 'Dhaka',
    sellerEmail: 'seller@bechedaw.com',
    status: 'approved',
    isFeatured: false,
    views: 88,
    daysAgo: 19,
  },
  {
    title: 'Nike Pegasus 40 Running Shoes (EU 42 / US 8.5)',
    description: 'Authentic Nike Pegasus 40 worn indoors on treadmill ~10 times. Clean sole tread, original box included.',
    images: ['https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=800&q=80'],
    price: 7200,
    category: 'Fashion',
    condition: 'like-new',
    location: 'Chattogram',
    sellerEmail: 'seller2@bechedaw.com',
    status: 'approved',
    isFeatured: false,
    views: 103,
    daysAgo: 17,
  },
  {
    title: 'Philips Essential Air Fryer 4.1L Digital (Black)',
    description: 'Rapid Air technology digital air fryer used lightly for 6 months. Non-stick basket has zero peeling, includes original manual.',
    images: ['https://images.unsplash.com/photo-1556911220-bff31c812dba?w=800&q=80'],
    price: 8500,
    category: 'Home Appliances',
    condition: 'like-new',
    location: 'Dhaka',
    sellerEmail: 'seller@bechedaw.com',
    status: 'approved',
    isFeatured: false,
    views: 127,
    daysAgo: 9,
  },
  {
    title: 'DeLonghi Dedica Espresso Coffee Machine (Stainless Steel)',
    description: 'Slim 15-bar pump espresso maker with milk frother wand, portafilter, and tamper. Descaled and tested before listing.',
    images: ['https://images.unsplash.com/photo-1517668808822-9ebb02f2a0e6?w=800&q=80'],
    price: 17800,
    category: 'Home Appliances',
    condition: 'refurbished',
    location: 'Dhaka',
    sellerEmail: 'seller@bechedaw.com',
    status: 'approved',
    isFeatured: false,
    views: 145,
    daysAgo: 6,
  },
  {
    title: 'Xiaomi Mi Air Purifier 3C (True HEPA Filter Included)',
    description: 'Quiet smart HEPA air purifier covering up to 38 sq. meters with Wi-Fi app control. Filter still at 72% life.',
    images: ['https://images.unsplash.com/photo-1585771724684-38269d6639fd?w=800&q=80'],
    price: 9200,
    category: 'Home Appliances',
    condition: 'used',
    location: 'Gazipur',
    sellerEmail: 'seller@bechedaw.com',
    status: 'approved',
    isFeatured: false,
    views: 79,
    daysAgo: 20,
  },
  {
    title: 'Samsung 24-Inch 75Hz IPS Frameless Monitor (LF24T350)',
    description: 'Crisp Full HD IPS monitor with HDMI & VGA ports, zero dead pixels, includes original stand and power brick.',
    images: ['https://images.unsplash.com/photo-1527443224154-c4a3942d3acf?w=800&q=80'],
    price: 10800,
    category: 'Electronics',
    condition: 'used',
    location: 'Khulna',
    sellerEmail: 'seller2@bechedaw.com',
    status: 'approved',
    isFeatured: false,
    views: 109,
    daysAgo: 12,
  },
  {
    title: 'iPad 9th Gen 64GB Wi-Fi (Space Grey) + Stylus',
    description: 'Clean iPad 9th generation great for note-taking and reading PDFs. Includes magnetic folio cover and third-party palm-rejection stylus.',
    images: ['https://images.unsplash.com/photo-1544244015-0df4b3ffc6b0?w=800&q=80'],
    price: 26500,
    category: 'Electronics',
    condition: 'used',
    location: 'Dhaka',
    sellerEmail: 'seller@bechedaw.com',
    status: 'approved',
    isFeatured: false,
    views: 162,
    daysAgo: 5,
  },
  // Pending moderation listings (for Admin review queue)
  {
    title: 'Logitech MX Master 3S Wireless Ergonomic Mouse',
    description: 'Quiet-click MX Master 3S with Logi Bolt receiver and USB-C cable. Waiting for admin approval before going live.',
    images: ['https://images.unsplash.com/photo-1527864550417-7fd91fc51a46?w=800&q=80'],
    price: 8200,
    category: 'Electronics',
    condition: 'like-new',
    location: 'Dhaka',
    sellerEmail: 'seller@bechedaw.com',
    status: 'pending',
    isFeatured: false,
    views: 0,
    daysAgo: 1,
  },
  {
    title: 'Nordic Solid Oak Bedside Nightstand',
    description: 'Compact minimalist oak nightstand with soft-close drawer. Ready for admin moderation.',
    images: ['https://images.unsplash.com/photo-1538688525198-9b88f6f53126?w=800&q=80'],
    price: 4600,
    category: 'Furniture',
    condition: 'like-new',
    location: 'Chattogram',
    sellerEmail: 'seller2@bechedaw.com',
    status: 'pending',
    isFeatured: false,
    views: 0,
    daysAgo: 1,
  },
  // Sold listings (linked to completed historical orders & reviews)
  {
    title: 'Apple MacBook Air M1 8GB/256GB (Space Grey)',
    description: 'Battery cycle 112, 92% health. Purchased locally with box and original 30W charger.',
    images: ['https://images.unsplash.com/photo-1517336714731-489689fd1ca8?w=800&q=80'],
    price: 68500,
    category: 'Electronics',
    condition: 'like-new',
    location: 'Dhaka',
    sellerEmail: 'seller@bechedaw.com',
    status: 'sold',
    isFeatured: false,
    views: 310,
    daysAgo: 35,
  },
  {
    title: 'Bose SoundLink Flex Bluetooth Portable Speaker',
    description: 'Waterproof portable speaker with deep bass and crystal vocals. Gently used for 4 months.',
    images: ['https://images.unsplash.com/photo-1608043152269-423dbba4e7e1?w=800&q=80'],
    price: 11200,
    category: 'Electronics',
    condition: 'used',
    location: 'Chattogram',
    sellerEmail: 'seller2@bechedaw.com',
    status: 'sold',
    isFeatured: false,
    views: 158,
    daysAgo: 22,
  },
];

async function ensureSeedUser(spec: SeedUserSpec) {
  let existing = await UserModel.findOne({ email: spec.email.toLowerCase() });
  if (!existing) {
    const auth = getAuth();
    await auth.api.signUpEmail({
      body: {
        name: spec.name,
        email: spec.email.toLowerCase(),
        password: spec.password,
        image: spec.profileImage,
      },
    });
    existing = await UserModel.findOne({ email: spec.email.toLowerCase() });
  }

  if (!existing) {
    throw new Error(`Failed to create seed user ${spec.email}`);
  }

  existing.role = spec.role;
  existing.sellerStatus = spec.sellerStatus;
  existing.profileImage = spec.profileImage;
  existing.phone = spec.phone;
  existing.address = spec.address;
  existing.businessName = spec.businessName || '';
  existing.businessDescription = spec.businessDescription || '';
  existing.isBanned = false;
  await existing.save();

  return existing;
}

async function runSeed() {
  console.log('[seed] Connecting to MongoDB...');
  await connectDatabase();

  // 1. Seed Users via BetterAuth so passwords & accounts are 100% real
  const userMap = new Map<string, Types.ObjectId>();
  for (const spec of SEED_USERS) {
    const u = await ensureSeedUser(spec);
    userMap.set(spec.email, u._id);
    console.log(`[seed] User ready: ${spec.email} (${spec.role}${spec.sellerStatus ? `/${spec.sellerStatus}` : ''})`);
  }

  const adminId = userMap.get('admin@bechedaw.com')!;
  const buyerId = userMap.get('buyer@bechedaw.com')!;
  const seller1Id = userMap.get('seller@bechedaw.com')!;
  const seller2Id = userMap.get('seller2@bechedaw.com')!;
  const pendingSellerId = userMap.get('pending.seller@bechedaw.com')!;

  // 2. Seed Seller Applications
  const seedApps = [
    {
      userId: seller1Id,
      businessName: 'Dhaka Verified Pre-Owned',
      businessDescription: 'Trusted Dhaka seller specializing in inspected smartphones and laptops.',
      nidOrDocument: '',
      status: 'approved' as const,
      reviewedBy: adminId,
      reviewedAt: new Date(Date.now() - 45 * 86400000),
      createdAt: new Date(Date.now() - 47 * 86400000),
    },
    {
      userId: seller2Id,
      businessName: 'Chattogram SecondLife Finds',
      businessDescription: 'Quality pre-owned furniture, bicycles, cameras, and home appliances.',
      nidOrDocument: '',
      status: 'approved' as const,
      reviewedBy: adminId,
      reviewedAt: new Date(Date.now() - 30 * 86400000),
      createdAt: new Date(Date.now() - 32 * 86400000),
    },
    {
      userId: pendingSellerId,
      businessName: 'Sylhet Vintage Wardrobe',
      businessDescription: 'Curated pre-owned ethnic wear, books, and handcrafted decor from Sylhet.',
      nidOrDocument: '',
      status: 'pending' as const,
      reviewedBy: null,
      reviewedAt: null,
      createdAt: new Date(Date.now() - 2 * 86400000),
    },
  ];

  for (const app of seedApps) {
    const exists = await SellerApplicationModel.findOne({
      userId: app.userId,
      businessName: app.businessName,
    });
    if (!exists) {
      await SellerApplicationModel.create(app);
    }
  }

  // 3. Seed Categories
  const categoryMap = new Map<string, Types.ObjectId>();
  for (const cat of SEED_CATEGORIES) {
    const doc = await CategoryModel.findOneAndUpdate(
      { name: cat.name },
      { $setOnInsert: cat },
      { upsert: true, new: true }
    );
    categoryMap.set(cat.name, doc._id);
  }
  console.log(`[seed] ${categoryMap.size} categories ready.`);

  // 4. Seed Listings (28 total: 24 approved, 2 pending, 2 sold)
  const listingMap = new Map<string, Types.ObjectId>();
  for (const item of SEED_LISTINGS) {
    const sellerId = userMap.get(item.sellerEmail)!;
    const categoryId = categoryMap.get(item.category)!;
    const createdDate = new Date(Date.now() - item.daysAgo * 86400000);

    let doc = await ListingModel.findOne({ title: item.title });
    if (!doc) {
      doc = await ListingModel.create({
        title: item.title,
        description: item.description,
        images: item.images,
        price: item.price,
        categoryId,
        condition: item.condition,
        location: item.location,
        sellerId,
        status: item.status,
        isFeatured: item.isFeatured,
        views: item.views,
        isDeleted: false,
        createdAt: createdDate,
        updatedAt: createdDate,
      });
    }
    listingMap.set(item.title, doc._id);
  }
  console.log(`[seed] ${listingMap.size} listings ready.`);

  // Add 3 wishlist items for buyer
  const wishlistIds = [
    listingMap.get('Apple iPhone 11 128GB (Black) — Battery 87%'),
    listingMap.get('Sony WH-1000XM4 Wireless Noise Cancelling Headphones'),
    listingMap.get('Ergonomic High-Back Mesh Office Chair with Lumbar Support'),
  ].filter(Boolean) as Types.ObjectId[];
  await UserModel.findByIdAndUpdate(buyerId, { $set: { wishlist: wishlistIds } });

  // 5. Seed Historical Orders, Payments & Reviews (idempotent by transactionId)
  const soldListing1 = await ListingModel.findById(
    listingMap.get('Apple MacBook Air M1 8GB/256GB (Space Grey)')
  ).lean();
  const soldListing2 = await ListingModel.findById(
    listingMap.get('Bose SoundLink Flex Bluetooth Portable Speaker')
  ).lean();

  if (soldListing1) {
    const existingPay1 = await PaymentModel.findOne({ transactionId: 'seed_txn_macbook_001' });
    if (!existingPay1) {
      const orderDate = new Date(Date.now() - 32 * 86400000);
      const order1 = await OrderModel.create({
        buyerId,
        sellerId: seller1Id,
        listingId: soldListing1._id,
        listingSnapshot: {
          title: soldListing1.title,
          image: soldListing1.images[0] || '',
          price: soldListing1.price,
          condition: soldListing1.condition,
          location: soldListing1.location,
        },
        amount: soldListing1.price,
        status: 'delivered',
        paymentStatus: 'paid',
        shippingAddress: 'House 14, Road 7, Dhanmondi, Dhaka',
        shippedAt: new Date(Date.now() - 30 * 86400000),
        deliveredAt: new Date(Date.now() - 28 * 86400000),
        createdAt: orderDate,
        updatedAt: orderDate,
      });

      await PaymentModel.create({
        orderId: order1._id,
        transactionId: 'seed_txn_macbook_001',
        amount: soldListing1.price,
        method: 'stripe',
        status: 'paid',
        gatewayResponse: { seeded: true, currency: 'bdt' },
        createdAt: orderDate,
      });

      await ReviewModel.create({
        orderId: order1._id,
        reviewerId: buyerId,
        sellerId: seller1Id,
        listingId: soldListing1._id,
        rating: 5,
        comment:
          'MacBook arrived exactly as described with 92% battery health and original box. Smooth Stripe checkout and fast delivery in Dhaka!',
        createdAt: new Date(Date.now() - 27 * 86400000),
      });
    }
  }

  if (soldListing2) {
    const existingPay2 = await PaymentModel.findOne({ transactionId: 'seed_txn_bose_002' });
    if (!existingPay2) {
      const orderDate = new Date(Date.now() - 18 * 86400000);
      const order2 = await OrderModel.create({
        buyerId,
        sellerId: seller2Id,
        listingId: soldListing2._id,
        listingSnapshot: {
          title: soldListing2.title,
          image: soldListing2.images[0] || '',
          price: soldListing2.price,
          condition: soldListing2.condition,
          location: soldListing2.location,
        },
        amount: soldListing2.price,
        status: 'delivered',
        paymentStatus: 'paid',
        shippingAddress: 'House 14, Road 7, Dhanmondi, Dhaka',
        shippedAt: new Date(Date.now() - 16 * 86400000),
        deliveredAt: new Date(Date.now() - 14 * 86400000),
        createdAt: orderDate,
        updatedAt: orderDate,
      });

      await PaymentModel.create({
        orderId: order2._id,
        transactionId: 'seed_txn_bose_002',
        amount: soldListing2.price,
        method: 'stripe',
        status: 'paid',
        gatewayResponse: { seeded: true, currency: 'bdt' },
        createdAt: orderDate,
      });

      await ReviewModel.create({
        orderId: order2._id,
        reviewerId: buyerId,
        sellerId: seller2Id,
        listingId: soldListing2._id,
        rating: 5,
        comment:
          'Great sound quality and careful bubble-wrap packaging from Chattogram. Verified sellers make Bechedaw feel much safer than Facebook groups.',
        createdAt: new Date(Date.now() - 13 * 86400000),
      });
    }
  }

  // Seed welcome notifications if none exist
  const notifCount = await NotificationModel.countDocuments();
  if (notifCount === 0) {
    await NotificationModel.insertMany([
      {
        userId: buyerId,
        type: 'payment_success',
        title: 'Payment Verified & Delivered',
        message: 'Your order for Bose SoundLink Flex Bluetooth Portable Speaker was delivered. Thank you for reviewing!',
        link: '/dashboard/user/orders',
      },
      {
        userId: seller1Id,
        type: 'listing_approved',
        title: 'Listings Live on Bechedaw.com',
        message: 'Your Electronics listings have been approved by moderation and are visible to buyers.',
        link: '/dashboard/seller/listings',
      },
      {
        userId: pendingSellerId,
        type: 'system',
        title: 'Seller Application Under Review',
        message: 'Your seller application for Sylhet Vintage Wardrobe is pending admin verification.',
        link: '/dashboard/seller',
      },
    ]);
  }

  console.log('[seed] Seeding completed successfully.');
  await disconnectDatabase();
}

runSeed().catch(async (err) => {
  console.error('[seed] Error:', err instanceof Error ? err.message : err);
  await disconnectDatabase();
  process.exit(1);
});
