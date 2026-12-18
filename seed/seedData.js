import bcrypt from 'bcryptjs';
import { Product } from '../models/Product.js';
import { User } from '../models/User.js';

export const SEED_PRODUCTS = [
  {
    name: 'iPhone 15 Pro MagSafe Case',
    slug: 'iphone-15-pro-magsafe-case',
    category: 'Mobile Cases',
    description:
      'Shock-absorbing matte polycarbonate shell with built-in N52 magnetic ring for snap-on MagSafe charging and raised camera bezel protection.',
    price: 19,
    originalPrice: 24,
    badge: '-20%',
    image: '/images/case-iphone.svg',
    stock: 42,
    featured: true,
    specs: ['N52 MagSafe Ring', '2m Drop Tested', 'Anti-Yellowing Matte Finish']
  },
  {
    name: 'Ultra-Slim Matte Armor Case',
    slug: 'ultra-slim-matte-armor-case',
    category: 'Mobile Cases',
    description:
      'Precision-molded TPU and aramid-textured backplate engineered for everyday grip without adding pocket bulk.',
    price: 16,
    originalPrice: 22,
    badge: 'NEW',
    image: '/images/case-armor.svg',
    stock: 35,
    featured: false,
    specs: ['1.2mm Slim Profile', 'Tactile Metal Buttons', 'Microfiber Lining']
  },
  {
    name: 'AuraPods Pro Wireless Earbuds',
    slug: 'aurapods-pro-wireless-earbuds',
    category: 'Headphones',
    description:
      'Active noise cancelling true-wireless earbuds with 30-hour USB-C charging case, dual beamforming mics, and crisp balanced drivers.',
    price: 89,
    originalPrice: 119,
    badge: 'NEW',
    image: '/images/earbuds-pro.jpg',
    stock: 28,
    featured: true,
    specs: ['Hybrid ANC up to 42dB', '30h Total Battery', 'IPX5 Sweat Resistant']
  },
  {
    name: 'Studio ANC Over-Ear Headphones',
    slug: 'studio-anc-over-ear-headphones',
    category: 'Headphones',
    description:
      'Memory-foam ear cushions, multipoint Bluetooth 5.3 pairing, and 45-hour playback built for focused work and travel.',
    price: 129,
    originalPrice: 159,
    badge: 'BESTSELLER',
    image: '/images/headphones-anc.svg',
    stock: 16,
    featured: true,
    specs: ['40mm Dynamic Drivers', '45h ANC Playback', 'USB-C Fast Charge']
  },
  {
    name: '65W GaN Dual-Port Fast Charger',
    slug: '65w-gan-dual-port-fast-charger',
    category: 'Chargers',
    description:
      'Compact Gallium Nitride wall adapter capable of powering a laptop and phone simultaneously with intelligent thermal protection.',
    price: 29,
    originalPrice: 39,
    badge: 'HOT',
    image: '/images/charger-gan.jpg',
    stock: 50,
    featured: true,
    specs: ['65W USB-C PD 3.0', 'Dual USB-C + USB-A', 'Foldable Travel Plug']
  },
  {
    name: '10000mAh MagSafe Power Bank',
    slug: '10000mah-magsafe-power-bank',
    category: 'Chargers',
    description:
      'Slim magnetic wireless power bank with kickstand and 20W wired USB-C bidirectional fast charging.',
    price: 39,
    originalPrice: 49,
    badge: '-20%',
    image: '/images/powerbank.jpg',
    stock: 24,
    featured: false,
    specs: ['10000mAh High-Density Cell', '15W Wireless + 20W USB-C', 'LED Battery Indicator']
  },
  {
    name: 'MacBook Pro 15" Padded Sleeve',
    slug: 'macbook-pro-15-padded-sleeve',
    category: 'Laptop Bags',
    description:
      'Splash-resistant woven exterior with plush fleece interior, corner impact guards, and front zippered accessory pocket.',
    price: 45,
    originalPrice: 55,
    badge: '',
    image: '/images/sleeve-laptop.svg',
    stock: 30,
    featured: true,
    specs: ['Fits 14"–16" Laptops', '360° Corner Cushioning', 'Water-Repellent Fabric']
  },
  {
    name: 'Commuter Water-Resistant Backpack',
    slug: 'commuter-water-resistant-backpack',
    category: 'Laptop Bags',
    description:
      'Structured 20L tech backpack with dedicated suspended laptop sleeve, luggage pass-through, and hidden passport pocket.',
    price: 69,
    originalPrice: 89,
    badge: 'POPULAR',
    image: '/images/laptop-backpack.jpg',
    stock: 18,
    featured: false,
    specs: ['20L Capacity', 'Suspended 16" Laptop Bay', 'Breathable Mesh Back']
  },
  {
    name: '4K Autofocus Streaming Webcam',
    slug: '4k-autofocus-streaming-webcam',
    category: 'Mics & Webcams',
    description:
      'Ultra-HD 4K Sony sensor webcam with HDR low-light correction, built-in privacy shutter, and dual stereo microphones.',
    price: 79,
    originalPrice: 99,
    badge: '4K UHD',
    image: '/images/webcam-4k.jpg',
    stock: 22,
    featured: true,
    specs: ['4K @ 30fps / 1080p @ 60fps', 'Physical Privacy Cover', 'USB-C Plug & Play']
  },
  {
    name: 'USB-C Studio Condenser Mic',
    slug: 'usb-c-studio-condenser-mic',
    category: 'Mics & Webcams',
    description:
      'Cardioid desktop microphone with zero-latency headphone monitoring, tap-to-mute top sensor, and weighted desk stand.',
    price: 54,
    originalPrice: 69,
    badge: 'NEW',
    image: '/images/mic-usb.jpg',
    stock: 19,
    featured: false,
    specs: ['Cardioid Polar Pattern', 'Tap-to-Mute LED', '24-bit / 96kHz Audio']
  },
  {
    name: 'Low-Profile Mechanical Keyboard',
    slug: 'low-profile-mechanical-keyboard',
    category: 'Keyboard & Mouse',
    description:
      'Tri-mode wireless mechanical keyboard with aluminum top frame, hot-swappable tactile switches, and Mac/Windows keycaps.',
    price: 95,
    originalPrice: 115,
    badge: 'HOT',
    image: '/images/keyboard-mech.svg',
    stock: 14,
    featured: false,
    specs: ['Bluetooth 5.1 + 2.4GHz + USB-C', 'Aluminum Unibody', '4000mAh Battery']
  },
  {
    name: 'Ergonomic Silent Wireless Mouse',
    slug: 'ergonomic-silent-wireless-mouse',
    category: 'Keyboard & Mouse',
    description:
      'Contoured productivity mouse with whisper-quiet switches, electromagnetic smart-scroll wheel, and multi-device pairing.',
    price: 34,
    originalPrice: 44,
    badge: '',
    image: '/images/mouse-wireless.svg',
    stock: 36,
    featured: false,
    specs: ['Up to 4000 DPI', '3-Device Quick Switch', 'Silent Click Switches']
  }
];

export async function ensureSeedData() {
  const productCount = await Product.countDocuments();
  if (productCount === 0) {
    await Product.insertMany(SEED_PRODUCTS);
    console.log(`Seeded ${SEED_PRODUCTS.length} initial GadgetAura products.`);
  }

  const userCount = await User.countDocuments();
  if (userCount === 0) {
    const [adminHash, demoHash] = await Promise.all([
      bcrypt.hash('Admin@123', 10),
      bcrypt.hash('Demo@123', 10)
    ]);

    await User.insertMany([
      {
        name: 'GadgetAura Admin',
        email: 'admin@gadgetaura.com',
        passwordHash: adminHash,
        role: 'admin',
        city: 'Ahmedabad',
        address: 'SG Highway Tech Hub'
      },
      {
        name: 'Demo Shopper',
        email: 'demo@gadgetaura.com',
        passwordHash: demoHash,
        role: 'customer',
        phone: '+91 98765 43210',
        address: '104 Parkview Residency',
        city: 'Surat',
        postalCode: '395007'
      }
    ]);
    console.log('Seeded default admin and demo customer accounts.');
  }
}
