'use client';

import { useState, useEffect, useRef } from 'react';
import Logo from '@/components/Logo';
import {
  connectEzoBluetooth,
  connectEzoSerial,
  getEzoConnectionStatus,
  printBillToEzoPrinter,
  generateTestSlipBytes,
  sendRawBytesToPrinter,
  printVia58mmWindow,
  generateHairMartUpiUrl,
  HAIR_MART_UPI_VPA,
  type BillPrintData,
} from '@/lib/thermalPrinter';
import { generateQrSvg } from '@/lib/qrCode';
import { OWNER_WHATSAPP_PHONE } from '@/lib/whatsapp';

interface ServiceItem {
  id: string;
  name: string;
  price: number;
  duration?: number;
  image?: string;
  category?: { id?: string; name: string; gender?: string };
  categoryName?: string;
}

interface Customer {
  id: string;
  name: string;
  phone: string;
  whatsapp?: string;
  status?: string;
  lastVisit?: string;
  totalSpent?: number;
  totalVisits?: number;
  notes?: string;
}

interface BillItem {
  serviceId: string;
  name: string;
  price: number;
  quantity: number;
  image?: string;
}

interface ChairOption {
  id: string;
  name: string;
  section: string;
  active: boolean;
  assignedStaff?: { name: string } | null;
}

interface ProductItem {
  id: string;
  name: string;
  brand: string;
  description?: string | null;
  image?: string | null;
  price: number;
  stock?: number | null;
  category?: string | null;
  active: boolean;
}

// ── Curated high-definition distinct salon photography ─────────────
// Every service gets a visually unique image — no repeats
const DISTINCT_SERVICE_IMAGES: Record<string, string> = {
  // ─── MEN'S SERVICES ───
  'normal hair cut': 'https://images.unsplash.com/photo-1622286342621-4bd786c2447c?w=500&auto=format&fit=crop&q=80',
  'hair cut (men)': 'https://images.unsplash.com/photo-1622286342621-4bd786c2447c?w=500&auto=format&fit=crop&q=80',
  'change of style': 'https://images.unsplash.com/photo-1599566150163-29194dcaad36?w=500&auto=format&fit=crop&q=80',
  'kids hair cut / kids (up to 10 yrs)': 'https://images.unsplash.com/photo-1503919545889-aef636e10ad4?w=500&auto=format&fit=crop&q=80',
  'kids hair cut': 'https://images.unsplash.com/photo-1503919545889-aef636e10ad4?w=500&auto=format&fit=crop&q=80',
  'head shave': 'https://images.unsplash.com/photo-1503951914875-452162b0f3f1?w=500&auto=format&fit=crop&q=80',
  'head shave for kids': 'https://images.unsplash.com/photo-1517445312882-bc9910d016b7?w=500&auto=format&fit=crop&q=80',
  'shaving': 'https://images.unsplash.com/photo-1512690459411-b9245aed614b?w=500&auto=format&fit=crop&q=80',
  'shave': 'https://images.unsplash.com/photo-1512690459411-b9245aed614b?w=500&auto=format&fit=crop&q=80',
  'beard setting': 'https://images.unsplash.com/photo-1621605815971-fbc98d665033?w=500&auto=format&fit=crop&q=80',
  'beard set': 'https://images.unsplash.com/photo-1621605815971-fbc98d665033?w=500&auto=format&fit=crop&q=80',
  'beard design': 'https://images.unsplash.com/photo-1585747860715-2ba37e788b70?w=500&auto=format&fit=crop&q=80',
  'beard trim': 'https://images.unsplash.com/photo-1517832606589-7629c3397143?w=500&auto=format&fit=crop&q=80',
  'beard colour': 'https://images.unsplash.com/photo-1578070181910-f1e514afdd08?w=500&auto=format&fit=crop&q=80',

  // ─── HAIR SPA & TREATMENT ───
  'express hair spa': 'https://images.unsplash.com/photo-1540555700478-4be289fbecef?w=500&auto=format&fit=crop&q=80',
  'moisturizing hair spa': 'https://images.unsplash.com/photo-1519699047748-de8e457a634e?w=500&auto=format&fit=crop&q=80',
  'repairing hair spa': 'https://images.unsplash.com/photo-1522337360788-8b13dee7a37e?w=500&auto=format&fit=crop&q=80',
  'fibre clinix treatment': 'https://images.unsplash.com/photo-1527799820374-dcf8d9d4a388?w=500&auto=format&fit=crop&q=80',
  'anti-dandruff treatment': 'https://images.unsplash.com/photo-1519735777090-ec97162dc266?w=500&auto=format&fit=crop&q=80',
  'anti-hair fall treatment': 'https://images.unsplash.com/photo-1487412947147-5cebf100ffc2?w=500&auto=format&fit=crop&q=80',

  // ─── MASSAGE ───
  'head massage': 'https://images.unsplash.com/photo-1519823551278-64ac92734fb1?w=500&auto=format&fit=crop&q=80',
  'head oil massage': 'https://images.unsplash.com/photo-1544161515-4ab6ce6db874?w=500&auto=format&fit=crop&q=80',
  'head tonic massage': 'https://images.unsplash.com/photo-1515377905703-c4788e51af15?w=500&auto=format&fit=crop&q=80',

  // ─── HAIR WASH & STYLING ───
  'head wash': 'https://images.unsplash.com/photo-1560066984-138dadb4c035?w=500&auto=format&fit=crop&q=80',
  'hair wash & setting': 'https://images.unsplash.com/photo-1560066984-138dadb4c035?w=500&auto=format&fit=crop&q=80',
  'hair styling': 'https://images.unsplash.com/photo-1605497788044-5a32c7078486?w=500&auto=format&fit=crop&q=80',

  // ─── HAIR COLOR ───
  'straightening / smoothing': 'https://images.unsplash.com/photo-1562322140-8baeececf3df?w=500&auto=format&fit=crop&q=80',
  'botox': 'https://images.unsplash.com/photo-1595476108010-b4d1f102b1b1?w=500&auto=format&fit=crop&q=80',
  'biotin': 'https://images.unsplash.com/photo-1580618672591-eb180b1a973f?w=500&auto=format&fit=crop&q=80',
  'grey coverage': 'https://images.unsplash.com/photo-1522337094346-2917730e7845?w=500&auto=format&fit=crop&q=80',
  'ammonia free grey coverage': 'https://images.unsplash.com/photo-1560869713-7d0a29430803?w=500&auto=format&fit=crop&q=80',
  'fashion colour': 'https://images.unsplash.com/photo-1492106087820-71f1a00d2b11?w=500&auto=format&fit=crop&q=80',
  "l'oréal colour": 'https://images.unsplash.com/photo-1527799820374-dcf8d9d4a388?w=500&auto=format&fit=crop&q=80',
  'streaks colour': 'https://images.unsplash.com/photo-1516975080664-ed2fc6a32937?w=500&auto=format&fit=crop&q=80',
  'crown colour': 'https://images.unsplash.com/photo-1560869713-7d0a29430803?w=500&auto=format&fit=crop&q=80',
  'normal hair black colour': 'https://images.unsplash.com/photo-1522337094346-2917730e7845?w=500&auto=format&fit=crop&q=80',

  // ─── WOMEN'S / UNISEX SERVICES ───
  'hair cut (women)': 'https://images.unsplash.com/photo-1560066984-138dadb4c035?w=500&auto=format&fit=crop&q=80',
  'facial': 'https://images.unsplash.com/photo-1570172619644-dfd03ed5d881?w=500&auto=format&fit=crop&q=80',
  'clean up': 'https://images.unsplash.com/photo-1596755389378-c31d21fd1273?w=500&auto=format&fit=crop&q=80',
  'threading': 'https://images.unsplash.com/photo-1616394584738-fc6e612e71b9?w=500&auto=format&fit=crop&q=80',
  'waxing': 'https://images.unsplash.com/photo-1515377905703-c4788e51af15?w=500&auto=format&fit=crop&q=80',
  'manicure': 'https://images.unsplash.com/photo-1604654894610-df63bc536371?w=500&auto=format&fit=crop&q=80',
  'pedicure': 'https://images.unsplash.com/photo-1519014816548-bf5fe059798b?w=500&auto=format&fit=crop&q=80',
  'bleach': 'https://images.unsplash.com/photo-1596755389378-c31d21fd1273?w=500&auto=format&fit=crop&q=80',
  'bridal makeup': 'https://images.unsplash.com/photo-1487412947147-5cebf100ffc2?w=500&auto=format&fit=crop&q=80',
  'party makeup': 'https://images.unsplash.com/photo-1526045478516-99145907023c?w=500&auto=format&fit=crop&q=80',
  'hair spa (women)': 'https://images.unsplash.com/photo-1519699047748-de8e457a634e?w=500&auto=format&fit=crop&q=80',
  'keratin treatment': 'https://images.unsplash.com/photo-1562322140-8baeececf3df?w=500&auto=format&fit=crop&q=80',
  'hair colour (women)': 'https://images.unsplash.com/photo-1492106087820-71f1a00d2b11?w=500&auto=format&fit=crop&q=80',
  'global colour': 'https://images.unsplash.com/photo-1516975080664-ed2fc6a32937?w=500&auto=format&fit=crop&q=80',
  'highlights': 'https://images.unsplash.com/photo-1580618672591-eb180b1a973f?w=500&auto=format&fit=crop&q=80',
  'hair straightening': 'https://images.unsplash.com/photo-1562322140-8baeececf3df?w=500&auto=format&fit=crop&q=80',
  'hair smoothing': 'https://images.unsplash.com/photo-1605497788044-5a32c7078486?w=500&auto=format&fit=crop&q=80',
  'd-tan': 'https://images.unsplash.com/photo-1596755389378-c31d21fd1273?w=500&auto=format&fit=crop&q=80',

  // ─── THREADING ───
  'threading - eyebrows': 'https://images.unsplash.com/photo-1616394584738-fc6e612e71b9?w=500&auto=format&fit=crop&q=80',
  'eyebrows': 'https://images.unsplash.com/photo-1616394584738-fc6e612e71b9?w=500&auto=format&fit=crop&q=80',
  'threading - upper lip': 'https://images.unsplash.com/photo-1570172619644-dfd03ed5d881?w=500&auto=format&fit=crop&q=80',
  'threading - chin & neck': 'https://images.unsplash.com/photo-1512290903672-613d969176bf?w=500&auto=format&fit=crop&q=80',
  'threading - forehead': 'https://images.unsplash.com/photo-1596755389378-c31d21fd1273?w=500&auto=format&fit=crop&q=80',
  'threading - sides': 'https://images.unsplash.com/photo-1522337360788-8b13dee7a37e?w=500&auto=format&fit=crop&q=80',
  'threading - full face': 'https://images.unsplash.com/photo-1560066984-138dadb4c035?w=500&auto=format&fit=crop&q=80',
  'full face threading': 'https://images.unsplash.com/photo-1560066984-138dadb4c035?w=500&auto=format&fit=crop&q=80',

  // ─── CLEAN UP & FACIAL ───
  'fruit clean up': 'https://images.unsplash.com/photo-1596755389378-c31d21fd1273?w=500&auto=format&fit=crop&q=80',
  'lotus clean up': 'https://images.unsplash.com/photo-1570172619644-dfd03ed5d881?w=500&auto=format&fit=crop&q=80',
  'mango clean up': 'https://images.unsplash.com/photo-1512290903672-613d969176bf?w=500&auto=format&fit=crop&q=80',
  'gold clean up': 'https://images.unsplash.com/photo-1519699047748-de8e457a634e?w=500&auto=format&fit=crop&q=80',
  'diamond clean up': 'https://images.unsplash.com/photo-1522337360788-8b13dee7a37e?w=500&auto=format&fit=crop&q=80',
  'wine clean up': 'https://images.unsplash.com/photo-1515377905703-c4788e51af15?w=500&auto=format&fit=crop&q=80',
  'raaga clean up': 'https://images.unsplash.com/photo-1540555700478-4be289fbecef?w=500&auto=format&fit=crop&q=80',
  'fruit facial': 'https://images.unsplash.com/photo-1570172619644-dfd03ed5d881?w=500&auto=format&fit=crop&q=80',
  'lotus facial': 'https://images.unsplash.com/photo-1596755389378-c31d21fd1273?w=500&auto=format&fit=crop&q=80',
  'mango facial': 'https://images.unsplash.com/photo-1512290903672-613d969176bf?w=500&auto=format&fit=crop&q=80',
  'gold facial': 'https://images.unsplash.com/photo-1519699047748-de8e457a634e?w=500&auto=format&fit=crop&q=80',
  'diamond facial': 'https://images.unsplash.com/photo-1522337360788-8b13dee7a37e?w=500&auto=format&fit=crop&q=80',
  'wine facial': 'https://images.unsplash.com/photo-1515377905703-c4788e51af15?w=500&auto=format&fit=crop&q=80',
  'raaga facial': 'https://images.unsplash.com/photo-1540555700478-4be289fbecef?w=500&auto=format&fit=crop&q=80',

  // ─── D-TAN ───
  'd - tan - ozone': 'https://images.unsplash.com/photo-1596755389378-c31d21fd1273?w=500&auto=format&fit=crop&q=80',
  'oxy glow - d - tan': 'https://images.unsplash.com/photo-1570172619644-dfd03ed5d881?w=500&auto=format&fit=crop&q=80',
  'raaga - d - tan': 'https://images.unsplash.com/photo-1512290903672-613d969176bf?w=500&auto=format&fit=crop&q=80',
  'o3 plus - d - tan': 'https://images.unsplash.com/photo-1522337360788-8b13dee7a37e?w=500&auto=format&fit=crop&q=80',
  'natures - d - tan': 'https://images.unsplash.com/photo-1515377905703-c4788e51af15?w=500&auto=format&fit=crop&q=80',

  // ─── PACKAGES ───
  'luxury package (first sitting)': 'https://images.unsplash.com/photo-1540555700478-4be289fbecef?w=500&auto=format&fit=crop&q=80',
  'luxury package': 'https://images.unsplash.com/photo-1540555700478-4be289fbecef?w=500&auto=format&fit=crop&q=80',

  // ─── CLASSIC WAXING ───
  'classic wax - full hand': 'https://images.unsplash.com/photo-1515377905703-c4788e51af15?w=500&auto=format&fit=crop&q=80',
  'classic wax - half hand': 'https://images.unsplash.com/photo-1544161515-4ab6ce6db874?w=500&auto=format&fit=crop&q=80',
  'classic wax - full legs': 'https://images.unsplash.com/photo-1519014816548-bf5fe059798b?w=500&auto=format&fit=crop&q=80',
  'classic wax - half legs': 'https://images.unsplash.com/photo-1519014816548-bf5fe059798b?w=500&auto=format&fit=crop&q=80',
  'classic wax - under arms': 'https://images.unsplash.com/photo-1512290903672-613d969176bf?w=500&auto=format&fit=crop&q=80',
  'classic wax - full waxing combo (fa+fl+ua)': 'https://images.unsplash.com/photo-1560066984-138dadb4c035?w=500&auto=format&fit=crop&q=80',
  'classic wax - full front': 'https://images.unsplash.com/photo-1570172619644-dfd03ed5d881?w=500&auto=format&fit=crop&q=80',
  'classic wax - midriff': 'https://images.unsplash.com/photo-1596755389378-c31d21fd1273?w=500&auto=format&fit=crop&q=80',
  'classic wax - bikini line': 'https://images.unsplash.com/photo-1515377905703-c4788e51af15?w=500&auto=format&fit=crop&q=80',
  'classic wax - full bikini': 'https://images.unsplash.com/photo-1544161515-4ab6ce6db874?w=500&auto=format&fit=crop&q=80',
  'classic wax - full body': 'https://images.unsplash.com/photo-1540555700478-4be289fbecef?w=500&auto=format&fit=crop&q=80',
  'classic wax - chin wax': 'https://images.unsplash.com/photo-1522337360788-8b13dee7a37e?w=500&auto=format&fit=crop&q=80',
  'classic wax - upper lip': 'https://images.unsplash.com/photo-1570172619644-dfd03ed5d881?w=500&auto=format&fit=crop&q=80',
  'classic wax - face': 'https://images.unsplash.com/photo-1616394584738-fc6e612e71b9?w=500&auto=format&fit=crop&q=80',

  // ─── RICA WAXING ───
  'rica wax - full hand': 'https://images.unsplash.com/photo-1515377905703-c4788e51af15?w=500&auto=format&fit=crop&q=80',
  'rica wax - half hand': 'https://images.unsplash.com/photo-1544161515-4ab6ce6db874?w=500&auto=format&fit=crop&q=80',
  'rica wax - full legs': 'https://images.unsplash.com/photo-1519014816548-bf5fe059798b?w=500&auto=format&fit=crop&q=80',
  'rica wax - half legs': 'https://images.unsplash.com/photo-1519014816548-bf5fe059798b?w=500&auto=format&fit=crop&q=80',
  'rica wax - under arms': 'https://images.unsplash.com/photo-1512290903672-613d969176bf?w=500&auto=format&fit=crop&q=80',
  'rica wax - full waxing combo (fa+fl+ua)': 'https://images.unsplash.com/photo-1560066984-138dadb4c035?w=500&auto=format&fit=crop&q=80',
  'rica wax - full front wax': 'https://images.unsplash.com/photo-1570172619644-dfd03ed5d881?w=500&auto=format&fit=crop&q=80',
  'rica wax - midriff': 'https://images.unsplash.com/photo-1596755389378-c31d21fd1273?w=500&auto=format&fit=crop&q=80',
  'rica wax - bikini line': 'https://images.unsplash.com/photo-1515377905703-c4788e51af15?w=500&auto=format&fit=crop&q=80',
  'rica wax - full bikini': 'https://images.unsplash.com/photo-1544161515-4ab6ce6db874?w=500&auto=format&fit=crop&q=80',
  'rica wax - full body (other than face & bikini)': 'https://images.unsplash.com/photo-1540555700478-4be289fbecef?w=500&auto=format&fit=crop&q=80',

  // ─── BRAZILIAN WAX ───
  'brazilian wax - full face': 'https://images.unsplash.com/photo-1616394584738-fc6e612e71b9?w=500&auto=format&fit=crop&q=80',
  'brazilian wax - upper lip': 'https://images.unsplash.com/photo-1570172619644-dfd03ed5d881?w=500&auto=format&fit=crop&q=80',
  'brazilian wax - chin': 'https://images.unsplash.com/photo-1522337360788-8b13dee7a37e?w=500&auto=format&fit=crop&q=80',
  'brazilian wax - under arms': 'https://images.unsplash.com/photo-1512290903672-613d969176bf?w=500&auto=format&fit=crop&q=80',
};

const DISTINCT_IMAGE_POOL = [
  'https://images.unsplash.com/photo-1622286342621-4bd786c2447c?w=500&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1621605815971-fbc98d665033?w=500&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1570172619644-dfd03ed5d881?w=500&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1560066984-138dadb4c035?w=500&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1562322140-8baeececf3df?w=500&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1512690459411-b9245aed614b?w=500&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1599566150163-29194dcaad36?w=500&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1522337360788-8b13dee7a37e?w=500&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1540555700478-4be289fbecef?w=500&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1519823551278-64ac92734fb1?w=500&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1580618672591-eb180b1a973f?w=500&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1516975080664-ed2fc6a32937?w=500&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1487412947147-5cebf100ffc2?w=500&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1544161515-4ab6ce6db874?w=500&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1596755389378-c31d21fd1273?w=500&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1604654894610-df63bc536371?w=500&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1605497788044-5a32c7078486?w=500&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1526045478516-99145907023c?w=500&auto=format&fit=crop&q=80',
];

export function optimizeImageUrl(url?: string | null): string {
  if (!url) return '';
  if (url.includes('images.unsplash.com')) {
    // Compress and downscale for high-density tablet/mobile POS performance
    return url.replace(/w=\d+/, 'w=140').replace(/q=\d+/, 'q=50');
  }
  return url;
}

function getServiceImage(name: string, index: number = 0): string {
  const key = name.toLowerCase().trim();
  let img = '';
  if (DISTINCT_SERVICE_IMAGES[key]) {
    img = DISTINCT_SERVICE_IMAGES[key];
  } else {
    // Try partial match
    for (const [k, url] of Object.entries(DISTINCT_SERVICE_IMAGES)) {
      if (key.includes(k) || k.includes(key)) {
        img = url;
        break;
      }
    }
  }
  if (!img) {
    // Fallback to deterministic item in image pool
    let hash = 0;
    for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash);
    const idx = Math.abs(hash + index) % DISTINCT_IMAGE_POOL.length;
    img = DISTINCT_IMAGE_POOL[idx];
  }
  return optimizeImageUrl(img);
}

const MEN_CATEGORIES_STORAGE_KEY = 'hairmart_pos_men_categories';
const WOMEN_CATEGORIES_STORAGE_KEY = 'hairmart_pos_women_categories';

const MEN_CATEGORIES = [
  'All',
  'Hair Cut & Shave',
  'Beard Grooming',
  'Hair Colouring',
  'Hair Spa & Massage',
  'Hair Forms',
  'Packages & Combos',
];

const WOMEN_CATEGORIES = [
  'All',
  'Hair Cut',
  'Threading',
  'Waxing',
  'Clean Up',
  'Facial',
  'Dee Tan',
  'Bleach',
  'Hair Spa',
  'Hair Forms',
  'Pedicure & Manicure',
  'Highlights & Colour',
  'Wash & Styling',
  'Hair Masque',
  'Packages',
];

function mergeCategoryOrder(saved: unknown, defaults: string[]): string[] {
  if (!Array.isArray(saved)) return defaults;
  const valid = new Set(defaults);
  const seen = new Set<string>();
  const merged: string[] = [];
  for (const item of saved) {
    if (typeof item === 'string' && valid.has(item) && !seen.has(item)) {
      seen.add(item);
      merged.push(item);
    }
  }
  for (const item of defaults) {
    if (!seen.has(item)) {
      seen.add(item);
      merged.push(item);
    }
  }
  return merged;
}

export default function AdminBillingPOSPage() {
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [posSection, setPosSection] = useState<'men' | 'women'>('men');
  const [menCategories, setMenCategories] = useState<string[]>(MEN_CATEGORIES);
  const [womenCategories, setWomenCategories] = useState<string[]>(WOMEN_CATEGORIES);
  const [draggingCategory, setDraggingCategory] = useState<string | null>(null);
  const [dropTargetCategory, setDropTargetCategory] = useState<string | null>(null);

  const categoryTabsRef = useRef<HTMLDivElement>(null);
  const dragPressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dragStartPosRef = useRef<{ x: number; y: number } | null>(null);
  const activeDragCatRef = useRef<string | null>(null);
  const dropTargetCatRef = useRef<string | null>(null);
  const suppressNextCatClickRef = useRef(false);
  const posSectionRef = useRef<'men' | 'women'>('men');

  // Service Management Modal state
  const [showServiceManager, setShowServiceManager] = useState(false);
  const [serviceCategories, setServiceCategories] = useState<Array<{id: string; name: string; gender?: string}>>([]);
  const [editingService, setEditingService] = useState<ServiceItem | null>(null);
  const [serviceFormMode, setServiceFormMode] = useState<'list' | 'add' | 'edit'>('list');
  const [serviceFormSection, setServiceFormSection] = useState<'women' | 'men' | 'unisex'>('women');
  const [serviceForm, setServiceForm] = useState({ name: '', price: '', duration: '', categoryId: '', description: '', image: '' });
  const [uploadingServiceImage, setUploadingServiceImage] = useState(false);
  const serviceFileInputRef = useRef<HTMLInputElement>(null);
  const [savingService, setSavingService] = useState(false);
  const [serviceManagerFilter, setServiceManagerFilter] = useState<'all' | 'men' | 'women'>('all');
  const [serviceManagerSearch, setServiceManagerSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [serviceSearch, setServiceSearch] = useState('');
  const [showAllServices, setShowAllServices] = useState(false);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [searchCustomer, setSearchCustomer] = useState('');
  const [isSearchingCustomer, setIsSearchingCustomer] = useState(false);

  // Selected customer & anonymous walk-in flag
  const [isWalkInAnonymous, setIsWalkInAnonymous] = useState(true);
  const [selectedCustomer, setSelectedCustomer] = useState<Customer>({
    id: 'walkin-anonymous',
    name: 'Walk-in Guest',
    phone: 'Not Provided',
    status: 'walk-in',
    lastVisit: 'Today',
    totalSpent: 0,
  });

  // Current Cart / Bill - start clean for POS operations
  const [billItems, setBillItems] = useState<BillItem[]>([]);

  const [discount, setDiscount] = useState<number>(0);
  const [gstRate, setGstRate] = useState<number>(0); // 0 = No GST, 5, 12, 18, 28, or custom
  const [customGstInput, setCustomGstInput] = useState<string>('');
  const [isCustomGst, setIsCustomGst] = useState<boolean>(false);
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'upi' | 'card' | 'other'>('cash');

  // Chair selection state
  const [chairs, setChairs] = useState<ChairOption[]>([]);
  const [selectedChairId, setSelectedChairId] = useState<string | null>(null);

  // Generate Bill Modal state
  const [showGenerateModal, setShowGenerateModal] = useState(false);
  const [sendWhatsApp, setSendWhatsApp] = useState(false);
  const [printPhysical, setPrintPhysical] = useState(true);
  const [billNotes, setBillNotes] = useState('');
  const [generatedBillNo, setGeneratedBillNo] = useState('HM-2025-06-0012');
  const [generatedDate, setGeneratedDate] = useState('');
  const [generatedTime, setGeneratedTime] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [successNotice, setSuccessNotice] = useState<string | null>(null);

  // ── Previous Bills & Reprint State ──
  const [showReprintModal, setShowReprintModal] = useState(false);
  const [reprintList, setReprintList] = useState<any[]>([]);
  const [reprintLoading, setReprintLoading] = useState(false);
  const [reprintSearch, setReprintSearch] = useState('');
  const [reprintFilter, setReprintFilter] = useState<'all' | 'today' | 'cash' | 'upi'>('all');
  const [reprintNotice, setReprintNotice] = useState<string | null>(null);
  const [lastCompletedBill, setLastCompletedBill] = useState<BillPrintData | null>(null);
  const [previewBill, setPreviewBill] = useState<BillPrintData | null>(null);

  // ── End of Day (EOD) Owner WhatsApp State ──
  const [showEodModal, setShowEodModal] = useState(false);
  const [eodLoading, setEodLoading] = useState(false);
  const [eodData, setEodData] = useState<any>(null);
  const [eodClosingNotes, setEodClosingNotes] = useState('');
  const [eodCopyNotice, setEodCopyNotice] = useState<string | null>(null);
  const [eodPeriodMode, setEodPeriodMode] = useState<'today' | 'yesterday' | 'custom'>('today');
  const [eodStartDate, setEodStartDate] = useState('');
  const [eodEndDate, setEodEndDate] = useState('');

  // New Client Modal (Phone only required)
  const [showNewClientModal, setShowNewClientModal] = useState(false);
  const [newClientForm, setNewClientForm] = useState({
    name: '',
    phone: '',
    whatsapp: '',
    status: 'new',
    notes: '',
  });

  const receiptRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Instant zero-millisecond render from cache on reload
    try {
      const cachedSrv = localStorage.getItem('pos_cached_services');
      const cachedCat = localStorage.getItem('pos_cached_categories');
      if (cachedSrv) setServices(JSON.parse(cachedSrv));
      if (cachedCat) setServiceCategories(JSON.parse(cachedCat));
    } catch {}

    loadInitialData();
    const now = new Date();
    setGeneratedDate(now.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }));
    setGeneratedTime(now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
  }, []);

  const loadInitialData = async () => {
    try {
      const [srvRes, custRes, chairRes] = await Promise.all([
        fetch('/api/services'),
        fetch('/api/customers?minimal=true'),
        fetch('/api/chairs'),
      ]);

      if (srvRes.ok) {
        const srvData = await srvRes.json();
        const loadedServices: ServiceItem[] = srvData.services || [];
        setServices(loadedServices);
        if (srvData.categories) setServiceCategories(srvData.categories);
        try {
          localStorage.setItem('pos_cached_services', JSON.stringify(loadedServices));
          if (srvData.categories) localStorage.setItem('pos_cached_categories', JSON.stringify(srvData.categories));
        } catch {}
      }

      if (custRes.ok) {
        const custData = await custRes.json();
        setCustomers(custData || []);
      }

      if (chairRes.ok) {
        const chairData = await chairRes.json();
        setChairs(chairData.filter((c: ChairOption) => c.active));
      }

      // Pre-load latest invoice for instant 1-click reprint
      try {
        const invRes = await fetch('/api/invoices?limit=1');
        if (invRes.ok) {
          const invData = await invRes.json();
          if (Array.isArray(invData) && invData.length > 0) {
            setLastCompletedBill(convertInvoiceToPrintData(invData[0]));
          }
        }
      } catch (e) {}
    } catch (err) {
      console.error('Failed to load POS data:', err);
    }
  };

  // ── Service Management CRUD ──
  const handleOpenServiceManager = () => {
    setServiceFormMode('list');
    setEditingService(null);
    setServiceFormSection(posSection);
    setServiceForm({ name: '', price: '', duration: '', categoryId: '', description: '', image: '' });
    setServiceManagerSearch('');
    setShowServiceManager(true);
  };

  const handleServiceImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingServiceImage(true);
    try {
      const data = new FormData();
      data.append('file', file);
      data.append('folder', 'services');

      const res = await fetch('/api/upload', {
        method: 'POST',
        body: data,
      });

      const json = await res.json();
      if (res.ok && json.url) {
        setServiceForm((prev) => ({ ...prev, image: json.url }));
      } else {
        alert(json.error || 'Failed to upload image. Please try again.');
      }
    } catch (err: any) {
      console.error(err);
      alert(err.message || 'Image upload failed');
    } finally {
      setUploadingServiceImage(false);
      if (e.target) e.target.value = '';
    }
  };

  const handleStartAddService = () => {
    setEditingService(null);
    const targetSection = posSection;
    setServiceFormSection(targetSection);
    const matched = serviceCategories.find((c) => c.gender === targetSection || c.gender === 'unisex');
    setServiceForm({
      name: '',
      price: '',
      duration: '30',
      categoryId: matched?.id || serviceCategories[0]?.id || '',
      description: '',
      image: '',
    });
    setServiceFormMode('add');
  };

  const handleStartEditService = (s: ServiceItem) => {
    setEditingService(s);
    const cat = serviceCategories.find((c) => c.id === (s.category?.id || (s as any).categoryId));
    const sec = (cat?.gender as 'women' | 'men' | 'unisex') || (isMenService(s) ? 'men' : 'women');
    setServiceFormSection(sec);
    setServiceForm({
      name: s.name,
      price: String(s.price || 0),
      duration: String(s.duration || ''),
      categoryId: cat?.id || s.category?.id || (s as any).categoryId || '',
      description: (s as any).description || '',
      image: s.image || '',
    });
    setServiceFormMode('edit');
  };

  const handleSaveService = async () => {
    if (!serviceForm.name.trim() || !serviceForm.categoryId) {
      alert('Service name and category are required.');
      return;
    }
    setSavingService(true);
    try {
      const payload = {
        name: serviceForm.name.trim(),
        price: serviceForm.price,
        duration: serviceForm.duration || null,
        categoryId: serviceForm.categoryId,
        description: serviceForm.description || null,
        image: serviceForm.image || null,
      };

      if (serviceFormMode === 'edit' && editingService) {
        await fetch(`/api/services/${editingService.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
      } else {
        await fetch('/api/services', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
      }

      // Refresh services
      const res = await fetch('/api/services');
      if (res.ok) {
        const data = await res.json();
        setServices(data.services || []);
        if (data.categories) setServiceCategories(data.categories);
      }
      setServiceFormMode('list');
      setEditingService(null);
      setServiceForm({ name: '', price: '', duration: '', categoryId: '', description: '', image: '' });
    } catch (err) {
      console.error(err);
      alert('Failed to save service.');
    } finally {
      setSavingService(false);
    }
  };

  const handleDeleteService = async (serviceId: string) => {
    if (!confirm('Are you sure you want to delete this service? This cannot be undone.')) return;
    try {
      const delRes = await fetch(`/api/services/${serviceId}`, { method: 'DELETE' });
      if (!delRes.ok) {
        const d = await delRes.json().catch(() => ({}));
        alert(d.error || 'Failed to delete service.');
        return;
      }
      const res = await fetch('/api/services');
      if (res.ok) {
        const data = await res.json();
        setServices(data.services || []);
      }
      alert('Service deleted successfully.');
    } catch (err: any) {
      console.error(err);
      alert(err.message || 'Failed to delete service.');
    }
  };

  // Add Service to Bill with distinct image
  const handleAddService = (service: ServiceItem, index: number) => {
    const img = service.image || getServiceImage(service.name, index);

    setBillItems((prev) => {
      const existingIdx = prev.findIndex((item) => item.serviceId === service.id);
      if (existingIdx >= 0) {
        const copy = [...prev];
        copy[existingIdx].quantity += 1;
        return copy;
      }
      return [
        ...prev,
        {
          serviceId: service.id,
          name: service.name,
          price: service.price,
          quantity: 1,
          image: img,
        },
      ];
    });
  };

  // Update item quantity
  const handleUpdateQty = (index: number, delta: number) => {
    setBillItems((prev) => {
      const copy = [...prev];
      const newQty = copy[index].quantity + delta;
      if (newQty <= 0) {
        return copy.filter((_, i) => i !== index);
      }
      copy[index].quantity = newQty;
      return copy;
    });
  };

  // Remove item
  const handleRemoveItem = (index: number) => {
    setBillItems((prev) => prev.filter((_, i) => i !== index));
  };

  // Clear bill
  const handleClearBill = () => {
    setBillItems([]);
    setDiscount(0);
    setGstRate(0);
    setCustomGstInput('');
    setIsCustomGst(false);
    setSelectedChairId(null);
  };

  // Calculations with precise numbers
  const subtotal = billItems.reduce((acc, item) => acc + item.price * item.quantity, 0);
  const taxableAmount = Math.max(0, subtotal - discount);
  const taxAmount = gstRate > 0 ? Math.round((taxableAmount * gstRate) / 100) : 0;
  const totalAmount = Math.max(0, taxableAmount + taxAmount);

  // Men & Women service partition helpers
  const isMenService = (s: ServiceItem) => {
    const g = s.category?.gender?.toLowerCase();
    if (g === 'men') return true;
    if (g === 'women') return false;
    const name = s.name.toLowerCase();
    if (name.includes('(men)') || name.includes('beard') || name.includes('shave')) return true;
    if (
      name.includes('(women)') ||
      name.includes('threading') ||
      name.includes('waxing') ||
      name.includes('clean up') ||
      name.includes('bridal') ||
      name.includes('makeup') ||
      name.includes('pedicure') ||
      name.includes('manicure') ||
      name.includes('keratin') ||
      name.includes('smoothing') ||
      name.includes('bleach')
    )
      return false;
    return true; // Unisex services like Hair Spa, Facial, Head Massage appear in both
  };

  const isWomenService = (s: ServiceItem) => {
    const g = s.category?.gender?.toLowerCase();
    if (g === 'women') return true;
    if (g === 'men') return false;
    const name = s.name.toLowerCase();
    if (
      name.includes('(women)') ||
      name.includes('threading') ||
      name.includes('waxing') ||
      name.includes('clean up') ||
      name.includes('bridal') ||
      name.includes('makeup') ||
      name.includes('pedicure') ||
      name.includes('manicure') ||
      name.includes('keratin') ||
      name.includes('smoothing') ||
      name.includes('bleach')
    )
      return true;
    if (name.includes('(men)') || name.includes('beard') || name.includes('shave')) return false;
    return true; // Unisex services appear in both
  };

  const menServices = services.filter(isMenService);
  const womenServices = services.filter(isWomenService);
  const activeSectionServices = posSection === 'men' ? menServices : womenServices;
  const otherSectionServices = posSection === 'men' ? womenServices : menServices;

  const currentCategories = posSection === 'men' ? menCategories : womenCategories;

  useEffect(() => {
    posSectionRef.current = posSection;
  }, [posSection]);

  // Restore saved category tab display order per salon section
  useEffect(() => {
    try {
      const savedMen = localStorage.getItem(MEN_CATEGORIES_STORAGE_KEY);
      if (savedMen) setMenCategories(mergeCategoryOrder(JSON.parse(savedMen), MEN_CATEGORIES));
      const savedWomen = localStorage.getItem(WOMEN_CATEGORIES_STORAGE_KEY);
      if (savedWomen) setWomenCategories(mergeCategoryOrder(JSON.parse(savedWomen), WOMEN_CATEGORIES));
    } catch {
      // Ignore malformed stored order and use defaults
    }
  }, []);

  // Global pointer & touch handlers for long-press category drag-and-drop
  useEffect(() => {
    const clearPressTimer = () => {
      if (dragPressTimerRef.current) {
        clearTimeout(dragPressTimerRef.current);
        dragPressTimerRef.current = null;
      }
    };

    const resetDragState = () => {
      clearPressTimer();
      dragStartPosRef.current = null;
      activeDragCatRef.current = null;
      dropTargetCatRef.current = null;
      setDraggingCategory(null);
      setDropTargetCategory(null);
    };

    const findTargetCategoryAtPoint = (clientX: number, clientY: number): string | null => {
      const container = categoryTabsRef.current;
      if (!container) return null;

      // Auto-scroll horizontal container when pointer is near left/right edge
      const containerRect = container.getBoundingClientRect();
      if (container.scrollWidth > container.clientWidth) {
        if (clientX < containerRect.left + 36) {
          container.scrollLeft -= 14;
        } else if (clientX > containerRect.right - 36) {
          container.scrollLeft += 14;
        }
      }

      const buttons = Array.from(container.querySelectorAll<HTMLButtonElement>('[data-category]'));
      if (buttons.length === 0) return null;

      // Exact/padded box hit test first so slight vertical drift doesn't drop target
      for (const btn of buttons) {
        const rect = btn.getBoundingClientRect();
        if (
          clientX >= rect.left - 4 &&
          clientX <= rect.right + 4 &&
          clientY >= rect.top - 22 &&
          clientY <= rect.bottom + 22
        ) {
          return btn.dataset.category || null;
        }
      }

      // Fallback: nearest tab center (works for both horizontal & wrapped rows)
      let closestCat: string | null = null;
      let minDist = Infinity;
      for (const btn of buttons) {
        const rect = btn.getBoundingClientRect();
        const cx = (rect.left + rect.right) / 2;
        const cy = (rect.top + rect.bottom) / 2;
        const dist = Math.hypot(clientX - cx, clientY - cy);
        if (dist < minDist) {
          minDist = dist;
          closestCat = btn.dataset.category || null;
        }
      }
      return closestCat;
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (activeDragCatRef.current) {
        const target = findTargetCategoryAtPoint(e.clientX, e.clientY);
        if (target && target !== dropTargetCatRef.current) {
          dropTargetCatRef.current = target;
          setDropTargetCategory(target);
        }
        return;
      }

      if (dragPressTimerRef.current && dragStartPosRef.current) {
        const dx = e.clientX - dragStartPosRef.current.x;
        const dy = e.clientY - dragStartPosRef.current.y;
        if (Math.hypot(dx, dy) > 8) {
          clearPressTimer();
          dragStartPosRef.current = null;
        }
      }
    };

    const finishDrag = () => {
      const fromCat = activeDragCatRef.current;
      const toCat = dropTargetCatRef.current;

      if (fromCat && toCat && fromCat !== toCat) {
        const isMen = posSectionRef.current === 'men';
        const setter = isMen ? setMenCategories : setWomenCategories;
        const storageKey = isMen ? MEN_CATEGORIES_STORAGE_KEY : WOMEN_CATEGORIES_STORAGE_KEY;
        setter((prev) => {
          const fromIdx = prev.indexOf(fromCat);
          const toIdx = prev.indexOf(toCat);
          if (fromIdx === -1 || toIdx === -1 || fromIdx === toIdx) return prev;
          const next = [...prev];
          const [moved] = next.splice(fromIdx, 1);
          next.splice(toIdx, 0, moved);
          try {
            localStorage.setItem(storageKey, JSON.stringify(next));
          } catch {
            // Ignore storage quota errors
          }
          return next;
        });
      }

      if (fromCat) {
        setTimeout(() => {
          suppressNextCatClickRef.current = false;
        }, 80);
      }
      resetDragState();
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (activeDragCatRef.current && e.cancelable) {
        e.preventDefault();
      }
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('pointerup', finishDrag);
    window.addEventListener('pointercancel', resetDragState);
    window.addEventListener('touchmove', handleTouchMove, { passive: false });

    return () => {
      clearPressTimer();
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', finishDrag);
      window.removeEventListener('pointercancel', resetDragState);
      window.removeEventListener('touchmove', handleTouchMove);
    };
  }, []);

  const handleCategoryPointerDown = (cat: string, e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (dragPressTimerRef.current) {
      clearTimeout(dragPressTimerRef.current);
      dragPressTimerRef.current = null;
    }
    dragStartPosRef.current = { x: e.clientX, y: e.clientY };
    dragPressTimerRef.current = setTimeout(() => {
      dragPressTimerRef.current = null;
      activeDragCatRef.current = cat;
      dropTargetCatRef.current = cat;
      suppressNextCatClickRef.current = true;
      setDraggingCategory(cat);
      setDropTargetCategory(cat);
      if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
        try {
          navigator.vibrate(20);
        } catch {
          // Ignore unsupported vibration calls
        }
      }
    }, 380);
  };

  // Filtered services
  const filteredServices = activeSectionServices.filter((s) => {
    if (serviceSearch.trim()) {
      const q = serviceSearch.toLowerCase().trim();
      const name = s.name.toLowerCase();
      const cat = (s.category?.name || s.categoryName || '').toLowerCase();
      const price = s.price.toString();
      return name.includes(q) || cat.includes(q) || price.includes(q);
    }

    if (selectedCategory === 'All') return true;
    const name = s.name.toLowerCase();
    const cat = (s.category?.name || s.categoryName || '').toLowerCase();

    if (posSection === 'men') {
      if (cat.toLowerCase() === selectedCategory.toLowerCase()) return true;
      if (selectedCategory === 'Hair Cut & Shave')
        return name.includes('cut') || name.includes('shav') || name.includes('hair') || cat.includes('cut') || cat.includes('shave');
      if (selectedCategory === 'Beard Grooming')
        return name.includes('beard') || name.includes('trim') || name.includes('shav');
      if (selectedCategory === 'Hair Colouring')
        return name.includes('color') || name.includes('colour') || name.includes('streak') || name.includes('grey') || cat.includes('colour') || cat.includes('color');
      if (selectedCategory === 'Hair Spa & Massage')
        return name.includes('spa') || name.includes('massag') || name.includes('dandruff') || name.includes('fall') || name.includes('clinix') || cat.includes('spa') || cat.includes('massage');
      if (selectedCategory === 'Hair Forms')
        return name.includes('smoothing') || name.includes('straightening') || name.includes('botox') || name.includes('biotin') || cat.includes('forms');
      if (selectedCategory === 'Packages & Combos')
        return name.includes('package') || name.includes('combo') || cat.includes('package') || cat.includes('combo');
      return cat.includes(selectedCategory.toLowerCase()) || name.includes(selectedCategory.toLowerCase());
    } else if (posSection === 'women') {
      if (cat.toLowerCase() === selectedCategory.toLowerCase()) return true;
      if (selectedCategory === 'Hair Cut') {
        return cat.toLowerCase() === 'hair cut' || (name.includes('cut') && !cat.includes('forms') && !name.includes('smoothening'));
      }
      if (selectedCategory === 'Threading') {
        return cat.toLowerCase() === 'threading' || name.includes('threading') || name.includes('eyebrow');
      }
      if (selectedCategory === 'Waxing') {
        return cat.toLowerCase() === 'waxing' || name.includes('wax');
      }
      if (selectedCategory === 'Clean Up') {
        return cat.toLowerCase() === 'clean up' || name.includes('clean up');
      }
      if (selectedCategory === 'Facial') {
        return cat.toLowerCase() === 'facial' || (name.includes('facial') && !name.includes('clean up'));
      }
      if (selectedCategory === 'Dee Tan') {
        return cat.toLowerCase() === 'dee tan' || cat.includes('tan') || name.includes('tan') || name.includes('de tan');
      }
      if (selectedCategory === 'Bleach') {
        return cat.toLowerCase() === 'bleach' || name.includes('bleach');
      }
      if (selectedCategory === 'Hair Spa') {
        return cat.toLowerCase() === 'hair spa' || name.includes('spa');
      }
      if (selectedCategory === 'Hair Forms') {
        return cat.toLowerCase() === 'hair forms' || name.includes('smoothening') || name.includes('rebonding') || name.includes('keratine') || name.includes('botox') || name.includes('biotin');
      }
      if (selectedCategory === 'Pedicure & Manicure') {
        return cat.toLowerCase().includes('pedicure') || cat.toLowerCase().includes('manicure') || name.includes('pedicure') || name.includes('manicure');
      }
      if (selectedCategory === 'Highlights & Colour' || selectedCategory === 'Crown Highlights & Colouring') {
        return cat.toLowerCase().includes('colour') || cat.toLowerCase().includes('highlight') || name.includes('colour') || name.includes('highlight') || name.includes('touch up');
      }
      if (selectedCategory === 'Wash & Styling' || selectedCategory === 'Hair Wash & Styling') {
        return cat.toLowerCase().includes('wash') || cat.toLowerCase().includes('blow') || name.includes('wash') || name.includes('blow') || name.includes('dry') || name.includes('iron');
      }
      if (selectedCategory === 'Hair Masque' || selectedCategory === 'Add On Masque') {
        return cat.toLowerCase().includes('masque') || name.includes('masque');
      }
      if (selectedCategory === 'Packages') {
        return cat.toLowerCase().includes('package') || name.includes('package') || name.includes('sitting') || name.includes('combo');
      }
      return cat.toLowerCase().includes(selectedCategory.toLowerCase()) || name.toLowerCase().includes(selectedCategory.toLowerCase());
    }
    return cat.includes(selectedCategory.toLowerCase()) || name.includes(selectedCategory.toLowerCase());
  });

  // Cross-section matches when searching
  const otherSectionMatches = serviceSearch.trim()
    ? otherSectionServices.filter((s) => {
        const q = serviceSearch.toLowerCase().trim();
        const name = s.name.toLowerCase();
        const cat = (s.category?.name || s.categoryName || '').toLowerCase();
        const price = s.price.toString();
        return name.includes(q) || cat.includes(q) || price.includes(q);
      })
    : [];

  const displayedServices = (posSection === 'women' && selectedCategory === 'All' && !serviceSearch.trim() && !showAllServices)
    ? filteredServices.slice(0, 36)
    : filteredServices;

  // Services filtered for service manager modal
  const baseManagerServices =
    serviceManagerFilter === 'all'
      ? services
      : serviceManagerFilter === 'men'
      ? menServices
      : womenServices;

  const managerFilteredServices = baseManagerServices.filter((s) => {
    if (!serviceManagerSearch.trim()) return true;
    const q = serviceManagerSearch.toLowerCase().trim();
    const name = s.name.toLowerCase();
    const cat = (s.category?.name || s.categoryName || '').toLowerCase();
    const price = s.price.toString();
    const desc = ((s as any).description || '').toLowerCase();
    return name.includes(q) || cat.includes(q) || price.includes(q) || desc.includes(q);
  });

  // Customer search suggestions (search by phone or name)
  const filteredCustomers = searchCustomer.trim()
    ? customers.filter(
        (c) =>
          c.name.toLowerCase().includes(searchCustomer.toLowerCase()) ||
          c.phone.includes(searchCustomer)
      )
    : [];

  const handleSelectCustomer = (c: Customer) => {
    setSelectedCustomer(c);
    setIsWalkInAnonymous(false);
    setSearchCustomer('');
    setIsSearchingCustomer(false);
  };

  // Option to proceed without customer details (Walk-in / Anonymous)
  const handleSetAnonymousWalkIn = () => {
    setIsWalkInAnonymous(true);
    setSelectedCustomer({
      id: 'walkin-anonymous',
      name: 'Walk-in Guest',
      phone: 'Not Provided',
      status: 'walk-in',
      lastVisit: 'Today',
      totalSpent: 0,
    });
    setSearchCustomer('');
    setIsSearchingCustomer(false);
  };

  // Create New Client - only contact number is required!
  const handleCreateNewClient = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newClientForm.phone || !newClientForm.phone.trim()) {
      alert('Please enter client contact number.');
      return;
    }

    try {
      const cleanPhone = newClientForm.phone.trim();
      const digits = cleanPhone.replace(/\D/g, '');
      const derivedName =
        newClientForm.name && newClientForm.name.trim()
          ? newClientForm.name.trim()
          : digits.length >= 4
          ? `Client ${digits.slice(-4)}`
          : `Client ${cleanPhone}`;

      const res = await fetch('/api/customers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: derivedName,
          phone: cleanPhone,
          whatsapp: newClientForm.whatsapp || cleanPhone,
          status: newClientForm.status || 'new',
          notes: newClientForm.notes,
        }),
      });

      if (res.ok) {
        const created = await res.json();
        setSelectedCustomer({
          id: created.id,
          name: created.name,
          phone: created.phone,
          status: created.status || 'new',
          lastVisit: 'Today',
          totalSpent: 0,
        });
        setIsWalkInAnonymous(false);
        setCustomers((prev) => [created, ...prev.filter((c) => c.id !== created.id)]);
        setShowNewClientModal(false);
        setNewClientForm({ name: '', phone: '', whatsapp: '', status: 'new', notes: '' });
        setSuccessNotice(`Client ${created.phone} attached to bill!`);
        setTimeout(() => setSuccessNotice(null), 3000);
      } else {
        const err = await res.json();
        alert(err.error || 'Failed to save customer');
      }
    } catch (err) {
      console.error(err);
      alert('Error creating client. Please try again.');
    }
  };

  // Open Generate Bill Modal
  const handleOpenGenerateBill = () => {
    if (billItems.length === 0) return;
    if (!selectedChairId) {
      alert('Please select a chair before generating the bill.');
      return;
    }
    const now = new Date();
    const randomNum = Math.floor(1000 + Math.random() * 9000);
    setGeneratedBillNo(`HM-2025-06-${randomNum}`);
    setGeneratedDate(now.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }));
    setGeneratedTime(now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
    setShowGenerateModal(true);
  };

  // Derived chair info
  const selectedChair = chairs.find(c => c.id === selectedChairId);
  const menChairs = chairs.filter(c => c.section === 'men');
  const womenChairs = chairs.filter(c => c.section === 'women');

  // EZO 58mm Printer Hardware State
  const [printerStatus, setPrinterStatus] = useState<'ready' | 'bluetooth' | 'serial'>('ready');
  const [printerDeviceName, setPrinterDeviceName] = useState<string>('EZO 58mm Portable');
  const [connectingPrinter, setConnectingPrinter] = useState(false);
  const [printerNotice, setPrinterNotice] = useState<string | null>(null);
  const [isAndroidNative, setIsAndroidNative] = useState(false);

  // Auto-detect native Android and saved printer on billing page mount
  useEffect(() => {
    async function checkNative() {
      try {
        const bt = await import('@/lib/bluetoothPrinter');
        if (bt.isNativeBluetoothAvailable()) {
          setIsAndroidNative(true);
          const saved = bt.getSavedPrinterAddress();
          if (saved) {
            const status = await bt.getPrinterStatus();
            if (status.status === 'connected') {
              setPrinterStatus('bluetooth');
              setPrinterDeviceName(status.deviceName || saved.name);
            } else {
              // Try connecting to saved printer automatically
              const conn = await bt.connectBluetoothPrinter(saved.address);
              if (conn.success) {
                setPrinterStatus('bluetooth');
                setPrinterDeviceName(conn.deviceName || saved.name);
              }
            }
          }
        }
      } catch {}
    }
    checkNative();
  }, []);

  // Connect EZO via Bluetooth (Android Native or Web Bluetooth)
  const handleConnectBluetooth = async () => {
    setConnectingPrinter(true);
    setPrinterNotice(null);

    if (isAndroidNative) {
      try {
        const bt = await import('@/lib/bluetoothPrinter');
        const avail = await bt.checkBluetoothAvailability();
        if (!avail.available || !avail.enabled) {
          setPrinterNotice('Please turn on Bluetooth in tablet settings.');
          setConnectingPrinter(false);
          return;
        }
        if (!avail.hasPermission) {
          const perm = await bt.requestBluetoothPermissions();
          if (!perm.granted) {
            setPrinterNotice('Bluetooth permission denied.');
            setConnectingPrinter(false);
            return;
          }
        }
        const list = await bt.listBluetoothPrinters();
        if (list.success && list.devices.length > 0) {
          const target = list.devices.find((d) => d.isPrinter) || list.devices[0];
          const conn = await bt.connectBluetoothPrinter(target.address);
          if (conn.success) {
            setPrinterStatus('bluetooth');
            setPrinterDeviceName(conn.deviceName || target.name);
            bt.savePrinterAddress(target.address, target.name);
            setPrinterNotice(`Connected to ${conn.deviceName || target.name}!`);
          } else {
            setPrinterNotice(conn.error || 'Connection failed.');
          }
        } else {
          setPrinterNotice('No paired printer found. Please pair in Android Settings.');
        }
      } catch (e: any) {
        setPrinterNotice(e.message || 'Bluetooth connection failed');
      }
      setConnectingPrinter(false);
      return;
    }

    try {
      const res = await connectEzoBluetooth();
      if (res.success) {
        setPrinterStatus('bluetooth');
        setPrinterDeviceName(res.deviceName || 'EZO 58mm (Bluetooth)');
        setPrinterNotice(`Connected to ${res.deviceName || 'EZO Bluetooth'}!`);
      } else {
        setPrinterNotice(res.error || 'Bluetooth pairing cancelled');
      }
    } catch (e: any) {
      setPrinterNotice(e.message || 'Bluetooth connection failed');
    } finally {
      setConnectingPrinter(false);
    }
  };

  // Connect EZO via USB Serial
  const handleConnectUSB = async () => {
    setConnectingPrinter(true);
    setPrinterNotice(null);
    try {
      const res = await connectEzoSerial();
      if (res.success) {
        setPrinterStatus('serial');
        setPrinterDeviceName('EZO 58mm (USB Serial)');
        setPrinterNotice('Connected via USB Serial Cable!');
      } else {
        setPrinterNotice(res.error || 'USB Serial connection failed');
      }
    } catch (e: any) {
      setPrinterNotice(e.message || 'Serial connection failed');
    } finally {
      setConnectingPrinter(false);
    }
  };

  // Test Print to EZO Printer
  const handleTestPrint = async () => {
    try {
      const testBytes = generateTestSlipBytes();
      const sent = await sendRawBytesToPrinter(testBytes);
      if (sent) {
        setPrinterNotice('Test slip printed via hardware connection!');
      } else {
        printVia58mmWindow({
          billNo: 'HM-TEST-58MM',
          date: generatedDate,
          time: generatedTime,
          customerName: 'Diagnostic Slip',
          items: [{ name: 'EZO 58mm Test Receipt', quantity: 1, price: 0 }],
          subtotal: 0,
          discount: 0,
          total: 0,
          paymentMethod: 'TEST OK',
        });
        setPrinterNotice('Test receipt sent to 58mm print driver!');
      }
    } catch (e: any) {
      alert('Test print error: ' + e.message);
    }
  };

  // Thermal Print trigger (Sends directly to EZO 58mm printer)
  const triggerThermalPrint = async () => {
    try {
      await printBillToEzoPrinter({
        billNo: generatedBillNo,
        date: generatedDate,
        time: generatedTime,
        customerName: isWalkInAnonymous ? 'Walk-in Guest' : selectedCustomer.name,
        customerPhone: isWalkInAnonymous ? 'Not Provided' : selectedCustomer.phone,
        items: billItems.map((b) => ({
          name: b.name,
          quantity: b.quantity,
          price: b.price,
        })),
        subtotal,
        discount,
        tax: taxAmount > 0 ? taxAmount : undefined,
        taxRate: gstRate > 0 ? gstRate : undefined,
        total: totalAmount,
        paymentMethod,
        notes: billNotes,
      });
    } catch (err) {
      console.error(err);
      window.print();
    }
  };

  // Trigger WhatsApp Bill
  const triggerWhatsAppBill = () => {
    if (isWalkInAnonymous || selectedCustomer.phone === 'Not Provided') {
      alert('Cannot send WhatsApp bill: Customer chose not to share contact number.');
      return;
    }
    const phone = selectedCustomer.phone.replace(/[^0-9]/g, '');
    if (!phone) {
      alert('Valid phone number not found for WhatsApp.');
      return;
    }
    const itemList = billItems
      .map((item) => `• ${item.name} x${item.quantity} = ₹${item.price * item.quantity}`)
      .join('\n');

    const message =
      `*HAIR MART STUDIO — SURATHKAL*\n` +
      `Bill No: ${generatedBillNo}\n` +
      `Date: ${generatedDate} ${generatedTime}\n` +
      `Customer: ${selectedCustomer.name}\n` +
      `Phone: ${selectedCustomer.phone}\n\n` +
      `*Services:*\n${itemList}\n\n` +
      `Subtotal: ₹${subtotal}\n` +
      (discount > 0 ? `Discount: ₹${discount}\n` : '') +
      (taxAmount > 0 ? `GST (${gstRate}%): +₹${taxAmount}\n` : '') +
      `*Total Amount: ₹${totalAmount}* (${paymentMethod.toUpperCase()})\n\n` +
      `Thank you for visiting HairMart! Keep looking good, always. ✨`;

    const url = `https://wa.me/${phone.startsWith('91') ? phone : '91' + phone}?text=${encodeURIComponent(message)}`;
    window.open(url, '_blank');
  };

  // Complete & Store Bill in Database
  const handleCompleteBill = async () => {
    setIsProcessing(true);
    try {
      const apptRes = await fetch('/api/appointments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerName: isWalkInAnonymous ? 'Walk-in Guest' : selectedCustomer.name,
          customerPhone: isWalkInAnonymous ? 'Not Provided' : selectedCustomer.phone,
          customerWhatsapp: isWalkInAnonymous ? null : selectedCustomer.phone,
          customerNote: billNotes,
          chairId: selectedChairId,
          date: new Date().toISOString(),
          time: generatedTime,
          status: 'completed',
          isWalkIn: isWalkInAnonymous,
          items: billItems.map((item) => ({
            serviceId: item.serviceId,
            name: item.name,
            quantity: item.quantity,
            price: item.price,
          })),
        }),
      });

      if (apptRes.ok) {
        const apptData = await apptRes.json();

        await fetch('/api/payments', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            appointmentId: apptData.id,
            amount: totalAmount,
            subtotal,
            discount,
            tax: taxAmount,
            method: paymentMethod,
            status: 'completed',
            printReceipt: printPhysical,
            whatsappStatus: sendWhatsApp && !isWalkInAnonymous ? 'sent' : 'not_requested',
            notes: billNotes,
            itemsJson: JSON.stringify(billItems),
          }),
        });

        if (printPhysical) {
          triggerThermalPrint();
        }

        if (sendWhatsApp && !isWalkInAnonymous) {
          triggerWhatsAppBill();
        }

        const billSnapshot: BillPrintData = {
          billNo: generatedBillNo,
          date: generatedDate,
          time: generatedTime,
          customerName: isWalkInAnonymous ? 'Walk-in Guest' : selectedCustomer.name,
          customerPhone: isWalkInAnonymous ? undefined : selectedCustomer.phone,
          items: billItems.map((b) => ({
            name: b.name,
            quantity: b.quantity,
            price: b.price,
          })),
          subtotal,
          discount,
          tax: taxAmount > 0 ? taxAmount : undefined,
          taxRate: gstRate > 0 ? gstRate : undefined,
          total: totalAmount,
          paymentMethod: paymentMethod.toUpperCase(),
          notes: billNotes,
        };
        setLastCompletedBill(billSnapshot);

        setSuccessNotice(`Bill #${generatedBillNo} generated successfully!`);
        setShowGenerateModal(false);
        handleClearBill();
        setTimeout(() => setSuccessNotice(null), 4000);
      } else {
        const err = await apptRes.json();
        alert(err.error || 'Failed to create bill. Please check inputs.');
      }
    } catch (err) {
      console.error(err);
      alert('Error generating bill. Please try again.');
    } finally {
      setIsProcessing(false);
    }
  };

  // ── Convert Stored Invoice to Universal Thermal Print Data ──
  const convertInvoiceToPrintData = (inv: any): BillPrintData => {
    let items: Array<{ name: string; quantity: number; price: number }> = [];
    if (inv.itemsJson) {
      try {
        const parsed = JSON.parse(inv.itemsJson);
        if (Array.isArray(parsed)) {
          items = parsed.map((it: any) => ({
            name: it.name || 'Salon Service',
            quantity: Number(it.quantity) || 1,
            price: Number(it.price) || 0,
          }));
        }
      } catch (e) {}
    }
    if (items.length === 0 && inv.appointment?.services) {
      items = inv.appointment.services.map((s: any) => ({
        name: s.service?.name || s.name || 'Salon Service',
        quantity: Number(s.quantity) || 1,
        price: Number(s.price) || 0,
      }));
    }
    if (items.length === 0) {
      items = [{ name: 'Salon Service', quantity: 1, price: Number(inv.total) || 0 }];
    }

    const d = new Date(inv.createdAt);
    const formattedDate = d.toLocaleDateString('en-GB', {
      timeZone: 'Asia/Kolkata',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
    const formattedTime = inv.appointment?.time || d.toLocaleTimeString('en-US', {
      timeZone: 'Asia/Kolkata',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });

    const custName = inv.customer?.name || inv.appointment?.customerName || 'Walk-in Guest';
    const custPhone = inv.customer?.phone || inv.appointment?.customerPhone || undefined;

    return {
      billNo: inv.invoiceNumber || 'HM-BILL',
      date: formattedDate,
      time: formattedTime,
      customerName: custName,
      customerPhone: custPhone === 'Not Provided' ? undefined : custPhone,
      items,
      subtotal: Number(inv.subtotal) || Number(inv.total) || 0,
      discount: Number(inv.discount) || 0,
      tax: inv.tax !== undefined && inv.tax !== null && Number(inv.tax) > 0 ? Number(inv.tax) : undefined,
      total: Number(inv.total) || 0,
      paymentMethod: (inv.paymentMethod || 'cash').toUpperCase(),
      notes: inv.notes || undefined,
    };
  };

  // ── Open Previous Bills Modal ──
  const openReprintModal = async (searchQuery = '') => {
    setShowReprintModal(true);
    setReprintLoading(true);
    setReprintNotice(null);
    try {
      const q = searchQuery ? `&search=${encodeURIComponent(searchQuery)}` : '';
      const res = await fetch(`/api/invoices?limit=50${q}`);
      if (res.ok) {
        const data = await res.json();
        setReprintList(Array.isArray(data) ? data : []);
      }
    } catch (e) {
      console.error('Failed to load previous bills:', e);
    } finally {
      setReprintLoading(false);
    }
  };

  // ── Thermal Reprint Handler (Universal EZO 58mm) ──
  const handleReprintInvoice = async (invOrPrintData: any) => {
    try {
      const printData: BillPrintData = invOrPrintData.items
        ? (invOrPrintData as BillPrintData)
        : convertInvoiceToPrintData(invOrPrintData);

      setReprintNotice(`Printing Bill #${printData.billNo}...`);
      await printBillToEzoPrinter(printData);
      setReprintNotice(`✅ Bill #${printData.billNo} sent to 58mm printer!`);
      setTimeout(() => setReprintNotice(null), 3500);
    } catch (err: any) {
      console.error('Reprint failed:', err);
      alert('Reprint failed: ' + (err.message || 'Unknown error'));
    }
  };

  // ── Quick Reprint Last Generated Bill ──
  const handleQuickReprintLastBill = async () => {
    if (lastCompletedBill) {
      await handleReprintInvoice(lastCompletedBill);
    } else {
      openReprintModal();
    }
  };

  // ── WhatsApp Previous Bill ──
  const handleWhatsAppPreviousBill = (inv: any) => {
    const printData = convertInvoiceToPrintData(inv);
    if (!printData.customerPhone || printData.customerPhone === 'Not Provided') {
      alert('Cannot send WhatsApp: Customer contact number was not provided for this bill.');
      return;
    }
    const phone = printData.customerPhone.replace(/[^0-9]/g, '');
    if (!phone) {
      alert('Valid phone number not found.');
      return;
    }
    const itemList = printData.items
      .map((item) => `• ${item.name} x${item.quantity} = ₹${item.price * item.quantity}`)
      .join('\n');

    const message =
      `*HAIR MART STUDIO — SURATHKAL*\n` +
      `*(DUPLICATE / REPRINT BILL)*\n` +
      `Bill No: ${printData.billNo}\n` +
      `Date: ${printData.date} ${printData.time}\n` +
      `Customer: ${printData.customerName}\n\n` +
      `*Services:*\n${itemList}\n\n` +
      `Subtotal: ₹${printData.subtotal}\n` +
      (printData.discount > 0 ? `Discount: ₹${printData.discount}\n` : '') +
      (printData.tax && printData.tax > 0 ? `GST${printData.taxRate ? ` (${printData.taxRate}%)` : ''}: +₹${printData.tax}\n` : '') +
      `*Total Amount: ₹${printData.total}* (${printData.paymentMethod})\n\n` +
      `Thank you for visiting HairMart! Keep looking good, always. ✨`;

    const url = `https://wa.me/${phone.startsWith('91') ? phone : '91' + phone}?text=${encodeURIComponent(message)}`;
    window.open(url, '_blank');
  };

  // ── End of Day (EOD) Report Handlers ──
  const getTodayIstString = () => {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());
  };

  const getYesterdayIstString = () => {
    const d = new Date();
    d.setDate(d.getDate() - 1);
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(d);
  };

  const loadEodData = async (start?: string, end?: string) => {
    setEodLoading(true);
    setEodCopyNotice(null);
    try {
      let url = '/api/reports/end-of-day';
      if (start && end) {
        url += `?startDate=${encodeURIComponent(start)}&endDate=${encodeURIComponent(end)}`;
      } else if (start) {
        url += `?date=${encodeURIComponent(start)}`;
      }
      const res = await fetch(url);
      if (res.ok) {
        const json = await res.json();
        setEodData(json);
      }
    } catch (e) {
      console.error('Failed to load EOD data:', e);
    } finally {
      setEodLoading(false);
    }
  };

  const openEodModal = async () => {
    const today = getTodayIstString();
    setEodPeriodMode('today');
    setEodStartDate(today);
    setEodEndDate(today);
    setEodClosingNotes('');
    setShowEodModal(true);
    loadEodData(today, today);
  };

  const handleEodPeriodChange = (mode: 'today' | 'yesterday' | 'custom') => {
    setEodPeriodMode(mode);
    if (mode === 'today') {
      const today = getTodayIstString();
      setEodStartDate(today);
      setEodEndDate(today);
      loadEodData(today, today);
    } else if (mode === 'yesterday') {
      const yesterday = getYesterdayIstString();
      setEodStartDate(yesterday);
      setEodEndDate(yesterday);
      loadEodData(yesterday, yesterday);
    }
  };

  const handleApplyCustomEodRange = () => {
    if (!eodStartDate && !eodEndDate) return;
    const start = eodStartDate || eodEndDate;
    const end = eodEndDate || eodStartDate;
    loadEodData(start, end);
  };

  const handleSendEodToOwner = async () => {
    if (!eodData) return;
    try {
      if (eodClosingNotes.trim() || eodPeriodMode !== 'today') {
        const res = await fetch('/api/reports/end-of-day', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            closingNotes: eodClosingNotes,
            startDate: eodStartDate,
            endDate: eodEndDate,
          }),
        });
        if (res.ok) {
          const updated = await res.json();
          window.open(updated.whatsappUrl, '_blank');
          setShowEodModal(false);
          return;
        }
      }
      window.open(eodData.whatsappUrl, '_blank');
      setShowEodModal(false);
    } catch (e: any) {
      alert('Could not open WhatsApp for owner: ' + e.message);
    }
  };

  const handleCopyEodReport = () => {
    if (!eodData?.reportMessage) return;
    navigator.clipboard.writeText(eodData.reportMessage);
    setEodCopyNotice('✅ EOD Report copied to clipboard! Paste directly into WhatsApp.');
    setTimeout(() => setEodCopyNotice(null), 4000);
  };

  return (
    <div>
      {/* Notice Banner */}
      {successNotice && (
        <div
          style={{
            background: 'rgba(34, 197, 94, 0.15)',
            border: '1px solid #22C55E',
            color: '#4ADE80',
            padding: '12px 16px',
            borderRadius: '8px',
            marginBottom: '16px',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
          }}
        >
          <span>✅</span>
          <span style={{ fontWeight: 600 }}>{successNotice}</span>
        </div>
      )}

      {/* POS Top Utility Bar: Quick Reprint & Previous Bills & Hardware Status */}
      <div
        style={{
          background: 'var(--surface-topbar-bar)',
          border: '1px solid rgba(212, 175, 55, 0.22)',
          borderRadius: '8px',
          padding: '6px 10px',
          marginBottom: '8px',
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '8px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          {/* Send End of Day Bills to Owner WhatsApp Button */}
          <button
            type="button"
            onClick={openEodModal}
            style={{
              background: 'linear-gradient(135deg, rgba(34, 197, 94, 0.22), rgba(34, 197, 94, 0.08))',
              border: '1px solid rgba(34, 197, 94, 0.5)',
              color: 'var(--semantic-green)',
              padding: '5px 10px',
              borderRadius: '6px',
              fontWeight: 700,
              fontSize: '11px',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              boxShadow: '0 2px 8px rgba(0,0,0,0.2)',
            }}
            title="Compile all today's bills, revenue, and staff attendance to send to owner WhatsApp (9035959286)"
          >
            <span>📲</span>
            <span>Send EOD to Owner (WhatsApp)</span>
          </button>
        </div>



      </div>

      {/* POS Layout: Services Grid (Left) + Current Bill with Customer Search (Right) */}
      <div className="pos-layout-grid" style={{ width: '100%', maxWidth: '100%', overflowX: 'hidden' }}>
        {/* Left Column: Select Services */}
        <div style={{ minWidth: 0, width: '100%', maxWidth: '100%', overflow: 'hidden' }}>
          {/* Two-Section Switcher: Men & Women */}
          <div className="pos-gender-switch-container">
            <button
              type="button"
              className={`pos-gender-switch-btn ${posSection === 'men' ? 'active' : ''}`}
              onClick={() => {
                setPosSection('men');
                setSelectedCategory('All');
              }}
            >
              <div className="pos-gender-switch-icon">🧔</div>
              <div className="pos-gender-switch-text">
                <span className="pos-gender-switch-title">MEN'S SALON</span>
                <span className="pos-gender-switch-sub">Haircuts, Grooming &amp; Spa</span>
              </div>
              <span className="pos-gender-count-badge">{menServices.length} Services</span>
            </button>

            <button
              type="button"
              className={`pos-gender-switch-btn ${posSection === 'women' ? 'active' : ''}`}
              onClick={() => {
                setPosSection('women');
                setSelectedCategory('All');
              }}
            >
              <div className="pos-gender-switch-icon">👩</div>
              <div className="pos-gender-switch-text">
                <span className="pos-gender-switch-title">WOMEN'S SALON</span>
                <span className="pos-gender-switch-sub">Styling, Facial &amp; Care</span>
              </div>
              <span className="pos-gender-count-badge">{womenServices.length} Services</span>
            </button>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
            <h2 style={{ fontSize: '13px', fontWeight: 700, color: 'var(--text-strong)', margin: 0 }}>
              {posSection === 'men' ? "Men's Services Catalogue" : "Women's Services Catalogue"}
            </h2>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                {filteredServices.length} services
              </span>
              <button
                type="button"
                onClick={handleOpenServiceManager}
                style={{
                  background: 'rgba(212, 175, 55, 0.15)',
                  border: '1px solid rgba(212, 175, 55, 0.4)',
                  color: 'var(--text-accent)',
                  padding: '4px 10px',
                  borderRadius: '6px',
                  fontSize: '11px',
                  fontWeight: 700,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '4px',
                  transition: 'all 0.2s',
                }}
              >
                ✏️ Edit Services
              </button>
            </div>
          </div>

          {/* Quick Service Search Bar */}
          <div style={{ position: 'relative', marginBottom: '8px' }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                background: 'var(--surface-input)',
                border: serviceSearch.trim()
                  ? '1px solid var(--gold-400)'
                  : '1px solid rgba(212, 175, 55, 0.28)',
                borderRadius: '7px',
                padding: '0 10px',
                boxShadow: serviceSearch.trim() ? '0 0 10px rgba(212, 175, 55, 0.15)' : 'none',
                transition: 'all 0.2s ease',
              }}
            >
              <span style={{ color: 'var(--gold-400)', marginRight: '8px', fontSize: '13px' }}>🔍</span>
              <input
                type="text"
                placeholder={`Search ${posSection === 'men' ? "Men's" : "Women's"} services (e.g. Haircut, Spa, Shave, 250)...`}
                value={serviceSearch}
                onChange={(e) => setServiceSearch(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') setServiceSearch('');
                }}
                style={{
                  width: '100%',
                  background: 'transparent',
                  border: 'none',
                  color: 'var(--text-strong)',
                  padding: '7px 0',
                  fontSize: '12px',
                  outline: 'none',
                }}
              />
              {serviceSearch.trim() && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <span
                    style={{
                      fontSize: '10px',
                      background: 'rgba(212, 175, 55, 0.2)',
                      color: 'var(--text-accent)',
                      padding: '2px 6px',
                      borderRadius: '4px',
                      fontWeight: 600,
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {filteredServices.length} found
                  </span>
                  <button
                    type="button"
                    onClick={() => setServiceSearch('')}
                    style={{
                      background: 'var(--surface-pill-strong)',
                      border: 'none',
                      color: 'var(--text-body)',
                      borderRadius: '50%',
                      width: '18px',
                      height: '18px',
                      fontSize: '10px',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                    }}
                    title="Clear search (Esc)"
                  >
                    ✕
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Subcategory Tabs (long-press any tab to drag & reorder) */}
          <div
            ref={categoryTabsRef}
            className={`pos-category-tabs ${draggingCategory ? 'is-reordering' : ''}`}
          >
            {currentCategories.map((cat) => {
              const isDragging = draggingCategory === cat;
              const isDropTarget = Boolean(
                draggingCategory && dropTargetCategory === cat && draggingCategory !== cat
              );
              return (
                <button
                  key={cat}
                  type="button"
                  data-category={cat}
                  title="Tap to filter • Press & hold to drag and reorder"
                  className={`pos-tab-btn ${selectedCategory === cat && !serviceSearch.trim() ? 'active' : ''} ${isDragging ? 'is-dragging' : ''} ${isDropTarget ? 'is-drop-target' : ''}`}
                  onPointerDown={(e) => handleCategoryPointerDown(cat, e)}
                  onContextMenu={(e) => {
                    if (activeDragCatRef.current || dragPressTimerRef.current) {
                      e.preventDefault();
                    }
                  }}
                  onClick={() => {
                    if (suppressNextCatClickRef.current) {
                      suppressNextCatClickRef.current = false;
                      return;
                    }
                    setSelectedCategory(cat);
                    setServiceSearch('');
                  }}
                >
                  {cat}
                </button>
              );
            })}
          </div>

          {/* Service Image Cards Grid */}
          <div className="pos-services-grid">
            {displayedServices.map((service, idx) => {
              const serviceImg = service.image || getServiceImage(service.name, idx);
              return (
                <div
                  key={service.id}
                  className="pos-service-card"
                  onClick={() => handleAddService(service, idx)}
                >
                  <div className="pos-service-img-wrapper">
                    <img
                      src={serviceImg}
                      alt={service.name}
                      className="pos-service-img"
                      loading="lazy"
                      decoding="async"
                      onError={(e) => {
                        (e.target as HTMLElement).style.opacity = '0';
                      }}
                    />
                    <div className="pos-service-overlay"></div>
                  </div>
                  <div className="pos-service-info">
                    <div className="pos-service-text">
                      <div className="pos-service-name" title={service.name}>
                        {service.name}
                      </div>
                      <div className="pos-service-price">₹{service.price}</div>
                    </div>
                    <button
                      type="button"
                      className="pos-service-add-btn"
                      title={`Add ${service.name}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleAddService(service, idx);
                      }}
                    >
                      +
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Empty state when no services match search or category */}
          {displayedServices.length === 0 && (
            <div
              style={{
                padding: '28px 16px',
                textAlign: 'center',
                background: 'var(--surface-card)',
                border: '1px dashed rgba(212, 175, 55, 0.25)',
                borderRadius: '8px',
                margin: '8px 0',
              }}
            >
              <div style={{ fontSize: '26px', marginBottom: '6px' }}>🔍</div>
              <div style={{ color: 'var(--text-strong)', fontSize: '13px', fontWeight: 600 }}>
                {serviceSearch.trim()
                  ? `No services found matching "${serviceSearch}" in ${posSection === 'men' ? "Men's Catalogue" : "Women's Catalogue"}`
                  : 'No services available in this category'}
              </div>
              {serviceSearch.trim() && otherSectionMatches.length > 0 && (
                <div style={{ marginTop: '12px' }}>
                  <button
                    type="button"
                    onClick={() => setPosSection(posSection === 'men' ? 'women' : 'men')}
                    style={{
                      background: 'linear-gradient(135deg, rgba(212, 175, 55, 0.25), rgba(212, 175, 55, 0.1))',
                      border: '1px solid var(--gold-400)',
                      color: 'var(--text-accent)',
                      padding: '6px 14px',
                      borderRadius: '6px',
                      fontSize: '11.5px',
                      fontWeight: 700,
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                    }}
                  >
                    <span>Found {otherSectionMatches.length} matching in {posSection === 'men' ? "Women's Salon" : "Men's Salon"}</span>
                    <span>→ Switch Section</span>
                  </button>
                </div>
              )}
              {serviceSearch.trim() && (
                <div style={{ marginTop: '10px' }}>
                  <button
                    type="button"
                    onClick={() => setServiceSearch('')}
                    style={{
                      background: 'var(--surface-pill)',
                      border: '1px solid var(--border-input)',
                      color: 'var(--text-soft)',
                      padding: '4px 12px',
                      borderRadius: '4px',
                      fontSize: '11px',
                      cursor: 'pointer',
                    }}
                  >
                    Clear Search
                  </button>
                </div>
              )}
            </div>
          )}

          {filteredServices.length > displayedServices.length && (
            <div style={{ textAlign: 'center', margin: '12px 0' }}>
              <button
                type="button"
                onClick={() => setShowAllServices(true)}
                style={{
                  background: 'rgba(212, 175, 55, 0.15)',
                  border: '1px solid var(--gold-500)',
                  color: 'var(--gold-400)',
                  padding: '6px 16px',
                  borderRadius: '20px',
                  fontSize: '12px',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                Show All {filteredServices.length} Services
              </button>
            </div>
          )}
        </div>

        {/* Right Column: Current Bill with Customer Lookup at the TOP */}
        <div style={{ minWidth: 0, width: '100%' }}>
          {/* ── Chair Selection (Required) ── */}
          <div className="pos-chair-selection-card">
            <div className="pos-chair-header">
              <span className="pos-chair-title">🪑 Select Chair</span>
              {selectedChair && (
                <span className="pos-chair-active-badge">
                  {selectedChair.section === 'men' ? '🧔' : '👩'} {selectedChair.name}
                </span>
              )}
            </div>

            {posSection === 'women' ? (
              <>
                {womenChairs.length > 0 && (
                  <div className="pos-chair-section">
                    <div className="pos-chair-section-label">Women's Section</div>
                    <div className="pos-chair-buttons">
                      {womenChairs.map((chair) => (
                        <button
                          key={chair.id}
                          type="button"
                          className={`pos-chair-btn women ${selectedChairId === chair.id ? 'active' : ''}`}
                          onClick={() => setSelectedChairId(chair.id)}
                        >
                          <span className="pos-chair-btn-name">{chair.name}</span>
                          {chair.assignedStaff && (
                            <span className="pos-chair-btn-staff">{chair.assignedStaff.name}</span>
                          )}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {menChairs.length > 0 && (
                  <div className="pos-chair-section" style={{ marginTop: '6px' }}>
                    <div className="pos-chair-section-label" style={{ opacity: 0.7 }}>Men's Section</div>
                    <div className="pos-chair-buttons">
                      {menChairs.map((chair) => (
                        <button
                          key={chair.id}
                          type="button"
                          className={`pos-chair-btn ${selectedChairId === chair.id ? 'active' : ''}`}
                          onClick={() => setSelectedChairId(chair.id)}
                        >
                          <span className="pos-chair-btn-name">{chair.name}</span>
                          {chair.assignedStaff && (
                            <span className="pos-chair-btn-staff">{chair.assignedStaff.name}</span>
                          )}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </>
            ) : (
              <>
                {menChairs.length > 0 && (
                  <div className="pos-chair-section">
                    <div className="pos-chair-section-label">Men's Section</div>
                    <div className="pos-chair-buttons">
                      {menChairs.map((chair) => (
                        <button
                          key={chair.id}
                          type="button"
                          className={`pos-chair-btn ${selectedChairId === chair.id ? 'active' : ''}`}
                          onClick={() => setSelectedChairId(chair.id)}
                        >
                          <span className="pos-chair-btn-name">{chair.name}</span>
                          {chair.assignedStaff && (
                            <span className="pos-chair-btn-staff">{chair.assignedStaff.name}</span>
                          )}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {womenChairs.length > 0 && (
                  <div className="pos-chair-section" style={{ marginTop: '6px' }}>
                    <div className="pos-chair-section-label" style={{ opacity: 0.7 }}>Women's Section</div>
                    <div className="pos-chair-buttons">
                      {womenChairs.map((chair) => (
                        <button
                          key={chair.id}
                          type="button"
                          className={`pos-chair-btn women ${selectedChairId === chair.id ? 'active' : ''}`}
                          onClick={() => setSelectedChairId(chair.id)}
                        >
                          <span className="pos-chair-btn-name">{chair.name}</span>
                          {chair.assignedStaff && (
                            <span className="pos-chair-btn-staff">{chair.assignedStaff.name}</span>
                          )}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}

            {chairs.length === 0 && (
              <div style={{ fontSize: '12px', color: 'var(--text-muted)', textAlign: 'center', padding: '12px' }}>
                No chairs configured. <a href="/admin/chairs" style={{ color: 'var(--gold-400)' }}>Set up chairs</a>
              </div>
            )}
          </div>

          <div className="pos-current-bill-card">
            {/* ── TOP OF CURRENT BILL: Customer Search Bar & Client Selection ── */}
            <div className="pos-bill-client-header">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px', gap: '8px', flexWrap: 'wrap' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span className="pos-bill-title">Current Bill</span>
                  {lastCompletedBill && (
                    <button
                      type="button"
                      onClick={handleQuickReprintLastBill}
                      style={{
                        background: 'rgba(212, 175, 55, 0.12)',
                        border: '1px solid rgba(212, 175, 55, 0.3)',
                        color: 'var(--gold-400)',
                        fontSize: '11px',
                        padding: '2px 8px',
                        borderRadius: '4px',
                        cursor: 'pointer',
                        fontWeight: 600,
                      }}
                      title="Quickly reprint the last generated bill"
                    >
                      ↺ Last #{lastCompletedBill.billNo.slice(-6)}
                    </button>
                  )}
                </div>
                <div style={{ display: 'flex', gap: '6px' }}>
                  <button
                    type="button"
                    onClick={() => openReprintModal()}
                    style={{
                      background: 'var(--surface-pill)',
                      border: '1px solid var(--border-input)',
                      color: 'var(--text-body)',
                      fontSize: '11px',
                      padding: '4px 8px',
                      borderRadius: '4px',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '4px',
                    }}
                    title="Find and reprint any previous bill"
                  >
                    🧾 Previous Bills
                  </button>
                  <button
                    type="button"
                    className="pos-bill-clear-btn"
                    onClick={handleClearBill}
                    title="Clear items in cart"
                  >
                    Clear All
                  </button>
                </div>
              </div>

              {/* Customer Search Bar directly in Current Bill */}
              <div style={{ position: 'relative', marginBottom: '8px' }}>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    background: 'var(--surface-input)',
                    border: '1px solid rgba(212, 175, 55, 0.25)',
                    borderRadius: '6px',
                    padding: '0 10px',
                  }}
                >
                  <span style={{ color: 'var(--text-muted)', marginRight: '6px', fontSize: '13px' }}>🔍</span>
                  <input
                    type="text"
                    placeholder="Search client by contact or name..."
                    value={searchCustomer}
                    onChange={(e) => {
                      setSearchCustomer(e.target.value);
                      setIsSearchingCustomer(true);
                    }}
                    onFocus={() => setIsSearchingCustomer(true)}
                    style={{
                      width: '100%',
                      background: 'transparent',
                      border: 'none',
                      color: 'var(--text-strong)',
                      padding: '8px 0',
                      fontSize: '12.5px',
                      outline: 'none',
                    }}
                  />
                  {searchCustomer && (
                    <button
                      type="button"
                      onClick={() => {
                        setSearchCustomer('');
                        setIsSearchingCustomer(false);
                      }}
                      style={{ color: 'var(--text-muted)', fontSize: '12px', cursor: 'pointer', padding: '2px' }}
                    >
                      ✕
                    </button>
                  )}
                </div>

                {/* Autocomplete Dropdown */}
                {isSearchingCustomer && searchCustomer.trim() && (
                  <div
                    style={{
                      position: 'absolute',
                      top: '100%',
                      left: 0,
                      right: 0,
                      background: 'var(--surface-panel)',
                      border: '1px solid rgba(212, 175, 55, 0.3)',
                      borderRadius: '6px',
                      marginTop: '4px',
                      zIndex: 60,
                      maxHeight: '200px',
                      overflowY: 'auto',
                      boxShadow: 'var(--shadow-lg)',
                    }}
                  >
                    {filteredCustomers.length > 0 ? (
                      filteredCustomers.map((c) => (
                        <div
                          key={c.id}
                          onClick={() => handleSelectCustomer(c)}
                          style={{
                            padding: '8px 12px',
                            borderBottom: '1px solid var(--border-subtle-line)',
                            cursor: 'pointer',
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                          }}
                        >
                          <div>
                            <div style={{ fontWeight: 600, color: 'var(--text-strong)', fontSize: '12.5px' }}>{c.name}</div>
                            <div style={{ fontSize: '11px', color: 'var(--gold-400)', fontVariantNumeric: 'tabular-nums' }}>
                              📞 {c.phone}
                            </div>
                          </div>
                          <span className={`pos-client-badge ${c.status || 'regular'}`}>
                            {c.status || 'Select'}
                          </span>
                        </div>
                      ))
                    ) : (
                      <div style={{ padding: '12px', fontSize: '11.5px', color: 'var(--text-muted)', textAlign: 'center' }}>
                        No client found. Click <b>+ New Client</b> to add by phone.
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Action Buttons: New Client (contact only) & Anonymous Walk-in */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px', marginBottom: '10px' }}>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => setShowNewClientModal(true)}
                  style={{
                    fontSize: '11.5px',
                    padding: '5px 8px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '4px',
                    fontWeight: 600,
                  }}
                >
                  <span>➕</span>
                  <span>New Client</span>
                </button>
                <button
                  type="button"
                  className={`btn btn-outline btn-sm ${isWalkInAnonymous ? 'btn-active-gold' : ''}`}
                  onClick={handleSetAnonymousWalkIn}
                  title="Proceed without asking for customer details"
                  style={{
                    fontSize: '11.5px',
                    padding: '5px 8px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '4px',
                    fontWeight: 600,
                  }}
                >
                  <span>🚶</span>
                  <span>Walk-in / Skip Details</span>
                </button>
              </div>

              {/* Active Client Pill */}
              <div
                style={{
                  background: isWalkInAnonymous ? 'var(--surface-subtle)' : 'rgba(212, 175, 55, 0.08)',
                  border: isWalkInAnonymous
                    ? '1px solid var(--border-input)'
                    : '1px solid rgba(212, 175, 55, 0.25)',
                  borderRadius: '6px',
                  padding: '8px 10px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                  <div
                    style={{
                      width: '26px',
                      height: '26px',
                      borderRadius: '50%',
                      background: isWalkInAnonymous ? 'var(--surface-avatar)' : 'var(--gold-500)',
                      color: isWalkInAnonymous ? 'var(--text-dim)' : '#0A0D14',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: '12px',
                      fontWeight: 700,
                      flexShrink: 0,
                    }}
                  >
                    {isWalkInAnonymous ? '🚶' : selectedCustomer.name?.charAt(0).toUpperCase() || '👤'}
                  </div>
                  <div style={{ minWidth: 0, overflow: 'hidden' }}>
                    <div
                      style={{
                        fontSize: '12.5px',
                        fontWeight: 600,
                        color: 'var(--text-strong)',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    >
                      {isWalkInAnonymous ? 'Walk-in Guest (No Details)' : selectedCustomer.name}
                    </div>
                    {!isWalkInAnonymous && (
                      <div
                        style={{
                          fontSize: '11px',
                          color: 'var(--gold-400)',
                          fontVariantNumeric: 'tabular-nums',
                        }}
                      >
                        {selectedCustomer.phone}
                      </div>
                    )}
                  </div>
                </div>

                <span
                  style={{
                    fontSize: '10px',
                    padding: '2px 6px',
                    borderRadius: '4px',
                    fontWeight: 700,
                    textTransform: 'uppercase',
                    letterSpacing: '0.04em',
                    background: isWalkInAnonymous ? 'var(--surface-pill)' : 'rgba(212, 175, 55, 0.2)',
                    color: isWalkInAnonymous ? 'var(--text-dim)' : 'var(--text-accent)',
                  }}
                >
                  {isWalkInAnonymous ? 'ANONYMOUS' : selectedCustomer.status || 'CLIENT'}
                </span>
              </div>
            </div>

            {/* ── Bill Line Items (Clean, without cluttered staff dropdowns) ── */}
            <div className="pos-bill-items-list">
              {billItems.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '30px 10px', color: 'var(--text-muted)', fontSize: '13px' }}>
                  No services added.<br />Click on any service card on the left to add.
                </div>
              ) : (
                billItems.map((item, idx) => (
                  <div key={`${item.serviceId}-${idx}`} className="pos-bill-item-row-classic">
                    {/* Item Thumbnail */}
                    <img
                      src={item.image || DISTINCT_IMAGE_POOL[idx % DISTINCT_IMAGE_POOL.length]}
                      alt={item.name}
                      className="pos-item-thumb-classic"
                    />

                    {/* Item Info (Clean, classic luxury layout) */}
                    <div className="pos-item-info-classic">
                      <div className="pos-item-name-classic" title={item.name}>
                        {item.name}
                      </div>
                      <div style={{ fontSize: '11px', color: 'var(--gold-400)', marginTop: '2px', fontVariantNumeric: 'tabular-nums' }}>
                        ₹{item.price} each
                      </div>
                    </div>

                    {/* Quantity Stepper (Fixed-width centered alignment) */}
                    <div className="pos-item-qty-classic">
                      <button
                        type="button"
                        className="pos-qty-btn-classic"
                        onClick={() => handleUpdateQty(idx, -1)}
                        title="Decrease quantity"
                      >
                        -
                      </button>
                      <span className="pos-qty-num-classic">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        className="pos-qty-btn-classic"
                        onClick={() => handleUpdateQty(idx, 1)}
                        title="Increase quantity"
                      >
                        +
                      </button>
                    </div>

                    {/* Price & Remove (Fixed-width right aligned numbers) */}
                    <div className="pos-item-price-col-classic">
                      <span className="pos-item-amount-classic">
                        ₹{(item.price * item.quantity).toLocaleString('en-IN')}
                      </span>
                      <button
                        type="button"
                        className="pos-item-del-btn-classic"
                        onClick={() => handleRemoveItem(idx)}
                        title="Remove service from bill"
                      >
                        🗑️
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* ── Numeric Summary Section (Perfect Tabular Alignment) ── */}
            <div className="pos-bill-summary-box-classic">
              <div className="pos-summary-line-classic">
                <span>Subtotal</span>
                <span className="pos-num-aligned">₹{subtotal.toLocaleString('en-IN')}</span>
              </div>
              <div className="pos-summary-line-classic">
                <span>Discount</span>
                <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                  <span>₹</span>
                  <input
                    type="number"
                    min="0"
                    max={subtotal}
                    value={discount || ''}
                    placeholder="0"
                    onChange={(e) => setDiscount(Number(e.target.value) || 0)}
                    className="pos-discount-input"
                  />
                </div>
              </div>

              {/* GST (Tax) Control */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', paddingTop: '4px' }}>
                <div className="pos-summary-line-classic">
                  <span>GST (Tax)</span>
                  <span className="pos-num-aligned">
                    {gstRate > 0 ? `+₹${taxAmount.toLocaleString('en-IN')}` : '₹0 (0%)'}
                  </span>
                </div>
                <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
                  {[
                    { label: 'None (0%)', rate: 0 },
                    { label: '5%', rate: 5 },
                    { label: '12%', rate: 12 },
                    { label: '18%', rate: 18 },
                    { label: '28%', rate: 28 },
                  ].map((preset) => {
                    const isSelected = !isCustomGst && gstRate === preset.rate;
                    return (
                      <button
                        key={preset.rate}
                        type="button"
                        onClick={() => {
                          setIsCustomGst(false);
                          setGstRate(preset.rate);
                          setCustomGstInput('');
                        }}
                        style={{
                          padding: '3px 8px',
                          fontSize: '11px',
                          borderRadius: '4px',
                          border: '1px solid',
                          borderColor: isSelected ? 'var(--gold-400)' : 'var(--border-input)',
                          background: isSelected ? 'rgba(212,175,55,0.22)' : 'var(--surface-subtle)',
                          color: isSelected ? 'var(--text-strong)' : 'var(--text-secondary)',
                          cursor: 'pointer',
                          fontWeight: isSelected ? 700 : 500,
                          transition: 'all 0.15s ease',
                        }}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    onClick={() => setIsCustomGst(true)}
                    style={{
                      padding: '3px 8px',
                      fontSize: '11px',
                      borderRadius: '4px',
                      border: '1px solid',
                      borderColor: isCustomGst ? 'var(--gold-400)' : 'var(--border-input)',
                      background: isCustomGst ? 'rgba(212,175,55,0.22)' : 'var(--surface-subtle)',
                      color: isCustomGst ? 'var(--text-strong)' : 'var(--text-secondary)',
                      cursor: 'pointer',
                      fontWeight: isCustomGst ? 700 : 500,
                      transition: 'all 0.15s ease',
                    }}
                  >
                    Custom %
                  </button>
                </div>
                {isCustomGst && (
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '4px', marginTop: '2px' }}>
                    <span style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>Custom Rate:</span>
                    <input
                      type="number"
                      min="0"
                      max="100"
                      step="0.5"
                      placeholder="e.g. 18"
                      value={customGstInput}
                      onChange={(e) => {
                        const val = e.target.value;
                        setCustomGstInput(val);
                        setGstRate(Number(val) || 0);
                      }}
                      className="pos-discount-input"
                      style={{ width: '60px' }}
                    />
                    <span style={{ fontSize: '12px', color: 'var(--text-strong)' }}>%</span>
                  </div>
                )}
              </div>

              <div className="pos-summary-total-classic">
                <span>Total</span>
                <span className="pos-total-aligned">₹{totalAmount.toLocaleString('en-IN')}</span>
              </div>
            </div>

            {/* Payment Method Selector */}
            <div className="pos-payment-selector">
              <div className="pos-payment-title">Payment Method</div>
              <div className="pos-payment-radios">
                {(['cash', 'upi', 'card', 'other'] as const).map((method) => (
                  <label
                    key={method}
                    className={`pos-payment-radio-label ${paymentMethod === method ? 'selected' : ''}`}
                    onClick={() => setPaymentMethod(method)}
                  >
                    <input
                      type="radio"
                      name="posPaymentMethod"
                      checked={paymentMethod === method}
                      onChange={() => setPaymentMethod(method)}
                      style={{ accentColor: 'var(--gold-400)' }}
                    />
                    <span style={{ textTransform: 'capitalize' }}>{method === 'upi' ? 'UPI' : method}</span>
                  </label>
                ))}
              </div>
            </div>

            {/* Generate Bill Button */}
            {!selectedChairId && billItems.length > 0 && (
              <div style={{ fontSize: '11.5px', color: '#F59E0B', textAlign: 'center', marginBottom: '8px', padding: '6px', background: 'rgba(245,158,11,0.08)', borderRadius: '6px', border: '1px solid rgba(245,158,11,0.2)' }}>
                ⚠️ Please select a chair above to generate the bill
              </div>
            )}
            <button
              type="button"
              className="pos-btn-generate"
              disabled={billItems.length === 0 || !selectedChairId}
              onClick={handleOpenGenerateBill}
            >
              Generate Bill {selectedChair ? `— ${selectedChair.section === 'men' ? '🧔' : '👩'} ${selectedChair.name}` : ''}
            </button>
          </div>
        </div>
      </div>

      {/* ═══════════════════════════════════════════════════════════════
          GENERATE BILL MODAL
         ═══════════════════════════════════════════════════════════════ */}
      {showGenerateModal && (
        <div className="thermal-modal-backdrop">
          <div className="thermal-modal-card">
            <div className="thermal-modal-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <button
                  type="button"
                  onClick={() => setShowGenerateModal(false)}
                  style={{ fontSize: '18px', color: 'var(--text-muted)', cursor: 'pointer' }}
                >
                  ←
                </button>
                <div>
                  <h3 style={{ fontSize: '16px', fontWeight: 700, color: 'var(--text-strong)', margin: 0 }}>
                    Generate Bill
                  </h3>
                  <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                    Review bill details and choose how to share/print.
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowGenerateModal(false)}
                style={{ color: 'var(--text-muted)', fontSize: '20px', cursor: 'pointer' }}
              >
                ✕
              </button>
            </div>

            <div className="thermal-modal-body">
              {/* Left Column: 58mm Thermal Receipt Preview */}
              <div>
                <div ref={receiptRef} className="thermal-receipt-paper printable-receipt">
                  <div className="thermal-receipt-header">
                    <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '6px' }}>
                      <Logo size="sm" showText={false} />
                    </div>
                    <div className="thermal-receipt-logo-title" style={{ fontFamily: 'var(--font-serif)', fontSize: '13px', fontWeight: 900, letterSpacing: '0.04em' }}>
                      HAIR MART STUDIO
                    </div>
                    <div className="thermal-receipt-subtitle" style={{ fontSize: '9px', fontWeight: 800, letterSpacing: '0.12em', color: '#333' }}>
                      UNISEX FAMILY SALON
                    </div>
                    <div style={{ fontSize: '9px', color: '#555', marginTop: '2px' }}>Surathkal, Mangalore • Ph: 0824-4060938</div>
                  </div>

                  <div className="thermal-receipt-meta">
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span>Bill No: <b>{generatedBillNo}</b></span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span>Date: {generatedDate}</span>
                      <span>Time: {generatedTime}</span>
                    </div>
                    {selectedChair && (
                      <div style={{ marginTop: '4px' }}>
                        Chair: <b>{selectedChair.section === 'men' ? 'Men' : 'Women'} — {selectedChair.name}</b>
                      </div>
                    )}
                    <div style={{ marginTop: '4px' }}>
                      Customer: <b>{isWalkInAnonymous ? 'Walk-in Guest' : selectedCustomer.name}</b>
                    </div>
                    {!isWalkInAnonymous && selectedCustomer.phone !== 'Not Provided' && (
                      <div>Phone: {selectedCustomer.phone}</div>
                    )}
                  </div>

                  <table className="thermal-receipt-table">
                    <thead>
                      <tr>
                        <th style={{ width: '55%' }}>Service</th>
                        <th style={{ width: '15%', textAlign: 'center' }}>Qty</th>
                        <th style={{ width: '30%', textAlign: 'right' }}>Amount</th>
                      </tr>
                    </thead>
                    <tbody>
                      {billItems.map((item, idx) => (
                        <tr key={idx}>
                          <td style={{ fontWeight: 600 }}>{item.name}</td>
                          <td style={{ textAlign: 'center', fontVariantNumeric: 'tabular-nums' }}>{item.quantity}</td>
                          <td style={{ textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>
                            ₹{(item.price * item.quantity).toLocaleString('en-IN')}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>

                  <div className="thermal-receipt-totals">
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span>Subtotal:</span>
                      <span style={{ fontVariantNumeric: 'tabular-nums' }}>₹{subtotal.toLocaleString('en-IN')}</span>
                    </div>
                    {discount > 0 && (
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span>Discount:</span>
                        <span style={{ fontVariantNumeric: 'tabular-nums' }}>-₹{discount.toLocaleString('en-IN')}</span>
                      </div>
                    )}
                    {taxAmount > 0 && (
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span>GST ({gstRate}%):</span>
                        <span style={{ fontVariantNumeric: 'tabular-nums' }}>+₹{taxAmount.toLocaleString('en-IN')}</span>
                      </div>
                    )}
                    <div className="thermal-receipt-grand-total">
                      <span>Total Amount</span>
                      <span style={{ fontVariantNumeric: 'tabular-nums' }}>₹{totalAmount.toLocaleString('en-IN')}</span>
                    </div>
                    <div style={{ fontSize: '10px', color: '#555', marginTop: '2px' }}>
                      Payment: {paymentMethod.toUpperCase()} (Recorded)
                    </div>
                  </div>

                  {/* Dynamic UPI Payment QR Code */}
                  <div style={{ textAlign: 'center', borderTop: '1px dashed #999', paddingTop: '10px', marginTop: '8px' }}>
                    <div style={{ fontSize: '9px', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.5px', color: '#333' }}>Scan & Pay via UPI</div>
                    <div
                      style={{ display: 'flex', justifyContent: 'center', margin: '6px 0 4px' }}
                      dangerouslySetInnerHTML={{
                        __html: generateQrSvg(
                          generateHairMartUpiUrl(totalAmount, generatedBillNo),
                          120
                        ),
                      }}
                    />
                    <div style={{ fontWeight: 900, fontSize: '10.5px', letterSpacing: '0.3px', color: '#000' }}>
                      Scan To Pay ₹{totalAmount.toLocaleString('en-IN')} /-
                    </div>
                    <div style={{ fontSize: '8px', color: '#666', marginTop: '2px' }}>
                      UPI: {HAIR_MART_UPI_VPA}
                    </div>
                  </div>

                  <div className="thermal-receipt-footer">
                    <div>Thank you for visiting HairMart!</div>
                    <div style={{ fontWeight: 400, marginTop: '2px' }}>Keep looking good, always.</div>
                  </div>
                </div>

                {/* Quick actions directly below receipt */}
                <div style={{ display: 'flex', gap: '8px', marginTop: '14px', maxWidth: '320px', margin: '14px auto 0' }}>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    style={{ flex: 1, fontSize: '12px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}
                    onClick={triggerThermalPrint}
                  >
                    <span>🖨️</span>
                    <span>Print Bill</span>
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    style={{ flex: 1, fontSize: '12px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}
                    onClick={triggerWhatsAppBill}
                    disabled={isWalkInAnonymous}
                  >
                    <span>💬</span>
                    <span>Send WhatsApp</span>
                  </button>
                </div>
              </div>

              {/* Right Column: Independent Bill Options & Printer Hardware */}
              <div>
                <h4 style={{ fontSize: '13px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--gold-400)', marginBottom: '12px' }}>
                  Bill Options
                </h4>

                {/* Toggle 1: WhatsApp Bill */}
                <div className="toggle-switch-card">
                  <div>
                    <div className="toggle-switch-title">Send WhatsApp Bill</div>
                    <div className="toggle-switch-desc">
                      {isWalkInAnonymous
                        ? 'Disabled: Walk-in guest without contact details'
                        : sendWhatsApp
                        ? `Customer will receive bill on WhatsApp (${selectedCustomer.phone})`
                        : 'WhatsApp sending disabled (Consent required)'}
                    </div>
                  </div>
                  <div
                    className={`switch-pill ${sendWhatsApp && !isWalkInAnonymous ? 'active' : ''}`}
                    onClick={() => {
                      if (!isWalkInAnonymous) setSendWhatsApp(!sendWhatsApp);
                    }}
                    style={{ opacity: isWalkInAnonymous ? 0.4 : 1, cursor: isWalkInAnonymous ? 'not-allowed' : 'pointer' }}
                  >
                    <div className="switch-handle"></div>
                  </div>
                </div>

                {/* Toggle 2: Physical Thermal Print */}
                <div className="toggle-switch-card">
                  <div>
                    <div className="toggle-switch-title">Print Physical Bill</div>
                    <div className="toggle-switch-desc">
                      Print using portable billing machine (EZO 58mm)
                    </div>
                  </div>
                  <div
                    className={`switch-pill ${printPhysical ? 'active' : ''}`}
                    onClick={() => setPrintPhysical(!printPhysical)}
                  >
                    <div className="switch-handle"></div>
                  </div>
                </div>

                {/* EZO 58mm Thermal Printer Hardware Card */}
                <h4 style={{ fontSize: '13px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--gold-400)', marginTop: '20px', marginBottom: '12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span>EZO 58mm Printer Machine</span>
                  <span style={{ fontSize: '10px', textTransform: 'none', color: 'var(--text-muted)' }}>58mm Roll / ESC-POS</span>
                </h4>

                <div
                  style={{
                    background: 'var(--surface-input-alt)',
                    border: '1px solid rgba(246, 201, 38, 0.25)',
                    borderRadius: '10px',
                    padding: '14px',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <div
                        style={{
                          width: '36px',
                          height: '36px',
                          borderRadius: '8px',
                          background: 'rgba(246, 201, 38, 0.1)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontSize: '18px',
                        }}
                      >
                        🖨️
                      </div>
                      <div>
                        <div style={{ fontSize: '13px', fontWeight: 700, color: 'var(--text-strong)' }}>
                          {printerDeviceName}
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11px', color: printerStatus !== 'ready' ? 'var(--semantic-green)' : 'var(--text-accent)', marginTop: '2px' }}>
                          <span
                            style={{
                              width: '7px',
                              height: '7px',
                              borderRadius: '50%',
                              background: printerStatus !== 'ready' ? '#22C55E' : 'var(--gold-400)',
                              display: 'inline-block',
                            }}
                          />
                          <span>
                            {printerStatus === 'bluetooth'
                              ? 'Wireless Bluetooth Connected'
                              : printerStatus === 'serial'
                              ? 'USB Serial Port Connected'
                              : 'Ready (Direct 58mm Roll Driver)'}
                          </span>
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      style={{ fontSize: '11px', padding: '5px 10px', color: 'var(--gold-400)', borderColor: 'rgba(246, 201, 38, 0.4)' }}
                      onClick={handleTestPrint}
                    >
                      ⚡ Test Print
                    </button>
                  </div>

                  {/* Connect Buttons */}
                  <div style={{ display: 'flex', gap: '8px', paddingTop: '8px', borderTop: '1px solid var(--border-subtle-line)' }}>
                    <button
                      type="button"
                      disabled={connectingPrinter}
                      onClick={handleConnectBluetooth}
                      className="btn btn-outline btn-sm"
                      style={{
                        flex: 1,
                        fontSize: '11px',
                        padding: '6px 8px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '4px',
                        background: printerStatus === 'bluetooth' ? 'rgba(34,197,94,0.1)' : 'transparent',
                        borderColor: printerStatus === 'bluetooth' ? '#22C55E' : 'var(--border-input)',
                      }}
                    >
                      <span>📶</span>
                      <span>{connectingPrinter ? 'Pairing...' : 'Pair Bluetooth'}</span>
                    </button>

                    <button
                      type="button"
                      disabled={connectingPrinter}
                      onClick={handleConnectUSB}
                      className="btn btn-outline btn-sm"
                      style={{
                        flex: 1,
                        fontSize: '11px',
                        padding: '6px 8px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '4px',
                        background: printerStatus === 'serial' ? 'rgba(34,197,94,0.1)' : 'transparent',
                        borderColor: printerStatus === 'serial' ? '#22C55E' : 'var(--border-input)',
                      }}
                    >
                      <span>🔌</span>
                      <span>USB Cable</span>
                    </button>
                  </div>

                  {printerNotice && (
                    <div style={{ marginTop: '8px', fontSize: '11px', color: 'var(--text-accent)', textAlign: 'center' }}>
                      ℹ️ {printerNotice}
                    </div>
                  )}
                </div>

                {/* Notes (Optional) */}
                <div style={{ marginTop: '16px' }}>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '6px' }}>
                    Notes (Optional)
                  </label>
                  <textarea
                    rows={2}
                    placeholder="Add any notes..."
                    value={billNotes}
                    onChange={(e) => setBillNotes(e.target.value)}
                    style={{ width: '100%', background: 'var(--surface-card-alt)', border: '1px solid var(--border-input)', borderRadius: '6px', color: 'var(--text-strong)', padding: '10px', fontSize: '13px', resize: 'none' }}
                  />
                </div>

                {/* Primary Action Button */}
                <div style={{ marginTop: '24px' }}>
                  <button
                    type="button"
                    className="pos-btn-generate"
                    disabled={isProcessing}
                    onClick={handleCompleteBill}
                    style={{ padding: '14px', fontSize: '15px' }}
                  >
                    {isProcessing ? 'Processing...' : 'Complete & Close'}
                  </button>

                  <div style={{ fontSize: '11px', color: 'var(--text-muted)', textAlign: 'center', marginTop: '10px' }}>
                    {printPhysical && sendWhatsApp && !isWalkInAnonymous
                      ? 'Print receipt AND send WhatsApp bill'
                      : printPhysical
                      ? 'Print receipt only (No WhatsApp)'
                      : sendWhatsApp && !isWalkInAnonymous
                      ? 'Send WhatsApp only (No physical print)'
                      : 'Store digital bill in system'}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════════
          NEW CLIENT MODAL (Contact number is enough; name optional)
         ═══════════════════════════════════════════════════════════════ */}
      {showNewClientModal && (
        <div className="thermal-modal-backdrop">
          <div style={{ background: 'var(--surface-card)', border: '1px solid rgba(212, 175, 55, 0.3)', borderRadius: '12px', width: '100%', maxWidth: '420px', padding: '24px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <div>
                <h3 style={{ fontSize: '16px', fontWeight: 700, color: 'var(--text-strong)', margin: 0 }}>
                  + New Client for Billing
                </h3>
                <div style={{ fontSize: '11.5px', color: 'var(--text-accent)', marginTop: '2px' }}>
                  Contact number is enough to proceed
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowNewClientModal(false)}
                style={{ color: 'var(--text-muted)', fontSize: '18px', cursor: 'pointer' }}
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateNewClient}>
              <div style={{ marginBottom: '14px' }}>
                <label style={{ display: 'block', fontSize: '12px', color: 'var(--text-strong)', fontWeight: 600, marginBottom: '4px' }}>
                  Contact Number * <span style={{ fontSize: '11px', color: 'var(--text-accent)' }}>(Required)</span>
                </label>
                <input
                  type="tel"
                  required
                  autoFocus
                  placeholder="e.g. 9876543210"
                  value={newClientForm.phone}
                  onChange={(e) => setNewClientForm({ ...newClientForm, phone: e.target.value, whatsapp: e.target.value })}
                  style={{
                    width: '100%',
                    background: 'var(--surface-panel)',
                    border: '1px solid rgba(212, 175, 55, 0.4)',
                    borderRadius: '6px',
                    color: 'var(--text-strong)',
                    padding: '11px 12px',
                    fontSize: '14px',
                    fontWeight: 600,
                    letterSpacing: '0.04em',
                    fontVariantNumeric: 'tabular-nums',
                  }}
                />
              </div>

              <div style={{ marginBottom: '14px' }}>
                <label style={{ display: 'block', fontSize: '12px', color: 'var(--text-secondary)', marginBottom: '4px' }}>
                  Customer Name <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>(Optional)</span>
                </label>
                <input
                  type="text"
                  placeholder="Optional (e.g. Rahul)"
                  value={newClientForm.name}
                  onChange={(e) => setNewClientForm({ ...newClientForm, name: e.target.value })}
                  style={{ width: '100%', background: 'var(--surface-panel)', border: '1px solid var(--border-input)', borderRadius: '6px', color: 'var(--text-strong)', padding: '10px 12px', fontSize: '13px' }}
                />
              </div>

              <div style={{ marginBottom: '18px' }}>
                <label style={{ display: 'block', fontSize: '12px', color: 'var(--text-secondary)', marginBottom: '4px' }}>
                  Client Notes <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>(Optional)</span>
                </label>
                <textarea
                  rows={2}
                  placeholder="Preferences, skin sensitivity, etc."
                  value={newClientForm.notes}
                  onChange={(e) => setNewClientForm({ ...newClientForm, notes: e.target.value })}
                  style={{ width: '100%', background: 'var(--surface-panel)', border: '1px solid var(--border-input)', borderRadius: '6px', color: 'var(--text-strong)', padding: '10px 12px', fontSize: '13px', resize: 'none' }}
                />
              </div>

              <div style={{ display: 'flex', gap: '10px' }}>
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={() => setShowNewClientModal(false)}
                  style={{ flex: 1 }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  style={{ flex: 1, fontWeight: 700 }}
                >
                  Save &amp; Select
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* ═══ SERVICE MANAGEMENT MODAL ═══ */}
      {showServiceManager && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.75)',
            zIndex: 9999,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px',
          }}
          onClick={() => setShowServiceManager(false)}
        >
          <div
            style={{
              background: 'var(--surface-modal)',
              border: '1px solid rgba(212,175,55,0.3)',
              borderRadius: '16px',
              width: '100%',
              maxWidth: '720px',
              maxHeight: '85vh',
              overflow: 'hidden',
              display: 'flex',
              flexDirection: 'column',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div
              style={{
                padding: '18px 22px',
                borderBottom: '1px solid var(--border-subtle-line)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <div>
                <h2 style={{ fontSize: '17px', fontWeight: 700, color: 'var(--text-strong)', margin: 0 }}>
                  ✏️ Manage Services
                </h2>
                <p style={{ fontSize: '12px', color: 'var(--text-muted)', margin: '4px 0 0' }}>
                  Add, edit or remove salon services. Changes reflect instantly in POS.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowServiceManager(false)}
                style={{ color: 'var(--text-muted)', fontSize: '20px', cursor: 'pointer', background: 'none', border: 'none' }}
              >
                ✕
              </button>
            </div>

            {/* Modal Body */}
            <div style={{ padding: '18px 22px', overflowY: 'auto', flex: 1 }}>
              {serviceFormMode === 'list' ? (
                <>
                  {/* Filter + Search + Add Button Row */}
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      marginBottom: '16px',
                      gap: '10px',
                      flexWrap: 'wrap',
                    }}
                  >
                    <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                      {(['all', 'men', 'women'] as const).map((f) => (
                        <button
                          key={f}
                          type="button"
                          onClick={() => setServiceManagerFilter(f)}
                          style={{
                            padding: '6px 14px',
                            borderRadius: '6px',
                            fontSize: '12px',
                            fontWeight: 600,
                            cursor: 'pointer',
                            border: serviceManagerFilter === f ? '1px solid var(--gold-400)' : '1px solid var(--border-input)',
                            background: serviceManagerFilter === f ? 'rgba(212,175,55,0.15)' : 'transparent',
                            color: serviceManagerFilter === f ? 'var(--text-accent)' : 'var(--text-secondary)',
                            transition: 'all 0.2s',
                          }}
                        >
                          {f === 'all' ? 'All Services' : f === 'men' ? "🧔 Men's" : "👩 Women's"}
                        </button>
                      ))}
                    </div>

                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '8px',
                        flex: 1,
                        justifyContent: 'flex-end',
                        minWidth: '240px',
                      }}
                    >
                      {/* Search Bar */}
                      <div
                        style={{
                          position: 'relative',
                          display: 'flex',
                          alignItems: 'center',
                          background: 'var(--surface-input)',
                          border: serviceManagerSearch.trim()
                            ? '1px solid var(--gold-400)'
                            : '1px solid var(--border-input)',
                          borderRadius: '8px',
                          padding: '0 10px',
                          width: '100%',
                          maxWidth: '240px',
                          boxShadow: serviceManagerSearch.trim() ? '0 0 10px rgba(212, 175, 55, 0.15)' : 'none',
                          transition: 'all 0.2s ease',
                        }}
                      >
                        <span
                          style={{
                            color: serviceManagerSearch.trim() ? 'var(--gold-400)' : 'var(--text-muted)',
                            fontSize: '13px',
                            marginRight: '6px',
                          }}
                        >
                          🔍
                        </span>
                        <input
                          type="text"
                          placeholder="Search services..."
                          value={serviceManagerSearch}
                          onChange={(e) => setServiceManagerSearch(e.target.value)}
                          style={{
                            background: 'transparent',
                            border: 'none',
                            color: 'var(--text-strong)',
                            padding: '6px 0',
                            fontSize: '12px',
                            outline: 'none',
                            width: '100%',
                          }}
                        />
                        {serviceManagerSearch && (
                          <button
                            type="button"
                            onClick={() => setServiceManagerSearch('')}
                            style={{
                              background: 'var(--surface-pill-strong)',
                              border: 'none',
                              color: 'var(--text-soft)',
                              borderRadius: '50%',
                              width: '16px',
                              height: '16px',
                              fontSize: '10px',
                              cursor: 'pointer',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              padding: 0,
                              marginLeft: '4px',
                            }}
                            title="Clear search"
                          >
                            ✕
                          </button>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={handleStartAddService}
                        style={{
                          background: 'var(--gold-400)',
                          color: '#0A0D14',
                          padding: '7px 16px',
                          borderRadius: '8px',
                          fontSize: '12.5px',
                          fontWeight: 700,
                          cursor: 'pointer',
                          border: 'none',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '5px',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        + Add Service
                      </button>
                    </div>
                  </div>

                  {/* Services Table */}
                  <div style={{ border: '1px solid var(--border-subtle-line)', borderRadius: '10px', overflow: 'hidden' }}>
                    {/* Table Header */}
                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns: '1fr 100px 80px 120px',
                        gap: '8px',
                        padding: '10px 14px',
                        background: 'var(--surface-subtle)',
                        borderBottom: '1px solid var(--border-subtle-line)',
                        fontSize: '11px',
                        fontWeight: 700,
                        color: 'var(--text-muted)',
                        textTransform: 'uppercase',
                        letterSpacing: '0.05em',
                      }}
                    >
                      <span>Service Name</span>
                      <span>Price</span>
                      <span>Category</span>
                      <span style={{ textAlign: 'right' }}>Actions</span>
                    </div>

                    {/* Service Rows */}
                    <div style={{ maxHeight: '380px', overflowY: 'auto' }}>
                      {managerFilteredServices.length === 0 ? (
                        <div style={{ padding: '30px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '13px' }}>
                          {serviceManagerSearch.trim()
                            ? `No services found matching "${serviceManagerSearch}".`
                            : 'No services found. Click "+ Add Service" to create one.'}
                        </div>
                      ) : (
                        managerFilteredServices.map((s) => (
                          <div
                            key={s.id}
                            style={{
                              display: 'grid',
                              gridTemplateColumns: '1fr 100px 80px 120px',
                              gap: '8px',
                              padding: '10px 14px',
                              alignItems: 'center',
                              borderBottom: '1px solid var(--border-faint)',
                              transition: 'background 0.15s',
                            }}
                          >
                            <div>
                              <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-strong)' }}>{s.name}</div>
                              {s.duration && (
                                <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '2px' }}>{s.duration} mins</div>
                              )}
                            </div>
                            <div style={{ fontSize: '13px', fontWeight: 700, color: 'var(--gold-400)' }}>₹{s.price}</div>
                            <div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>
                              {s.category?.gender === 'men' ? '🧔' : s.category?.gender === 'women' ? '👩' : '🔄'}{' '}
                              {s.category?.gender || 'Unisex'}
                            </div>
                            <div style={{ display: 'flex', gap: '6px', justifyContent: 'flex-end' }}>
                              <button
                                type="button"
                                onClick={() => handleStartEditService(s)}
                                style={{
                                  background: 'rgba(59,130,246,0.15)',
                                  border: '1px solid rgba(59,130,246,0.3)',
                                  color: 'var(--semantic-blue)',
                                  padding: '5px 10px',
                                  borderRadius: '6px',
                                  fontSize: '11px',
                                  fontWeight: 600,
                                  cursor: 'pointer',
                                }}
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteService(s.id)}
                                style={{
                                  background: 'rgba(239,68,68,0.12)',
                                  border: '1px solid rgba(239,68,68,0.3)',
                                  color: 'var(--semantic-red)',
                                  padding: '5px 10px',
                                  borderRadius: '6px',
                                  fontSize: '11px',
                                  fontWeight: 600,
                                  cursor: 'pointer',
                                }}
                              >
                                Delete
                              </button>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </>
              ) : (
                /* Add / Edit Service Form */
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '18px' }}>
                    <button
                      type="button"
                      onClick={() => setServiceFormMode('list')}
                      style={{
                        background: 'var(--surface-pill)',
                        border: '1px solid var(--border-input)',
                        color: 'var(--text-secondary)',
                        padding: '6px 12px',
                        borderRadius: '6px',
                        fontSize: '12px',
                        cursor: 'pointer',
                      }}
                    >
                      ← Back
                    </button>
                    <h3 style={{ fontSize: '15px', fontWeight: 700, color: 'var(--text-strong)', margin: 0 }}>
                      {serviceFormMode === 'add' ? '+ Add New Service' : `Edit: ${editingService?.name}`}
                    </h3>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                    {/* Service Name */}
                    <div>
                      <label style={{ display: 'block', fontSize: '12px', color: 'var(--text-strong)', fontWeight: 600, marginBottom: '4px' }}>
                        Service Name *
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. Normal Hair Cut"
                        value={serviceForm.name}
                        onChange={(e) => setServiceForm({ ...serviceForm, name: e.target.value })}
                        style={{
                          width: '100%',
                          background: 'var(--surface-panel)',
                          border: '1px solid rgba(212,175,55,0.4)',
                          borderRadius: '8px',
                          color: 'var(--text-strong)',
                          padding: '11px 14px',
                          fontSize: '14px',
                          fontWeight: 600,
                        }}
                      />
                    </div>

                    {/* Price & Duration Row */}
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                      <div>
                        <label style={{ display: 'block', fontSize: '12px', color: 'var(--text-secondary)', fontWeight: 600, marginBottom: '4px' }}>
                          Price (₹) *
                        </label>
                        <input
                          type="number"
                          min="0"
                          step="10"
                          placeholder="e.g. 150"
                          value={serviceForm.price}
                          onChange={(e) => setServiceForm({ ...serviceForm, price: e.target.value })}
                          style={{
                            width: '100%',
                            background: 'var(--surface-panel)',
                            border: '1px solid var(--border-input)',
                            borderRadius: '8px',
                            color: 'var(--text-strong)',
                            padding: '11px 14px',
                            fontSize: '14px',
                          }}
                        />
                      </div>
                      <div>
                        <label style={{ display: 'block', fontSize: '12px', color: 'var(--text-secondary)', fontWeight: 600, marginBottom: '4px' }}>
                          Duration (mins)
                        </label>
                        <input
                          type="number"
                          min="0"
                          placeholder="e.g. 30"
                          value={serviceForm.duration}
                          onChange={(e) => setServiceForm({ ...serviceForm, duration: e.target.value })}
                          style={{
                            width: '100%',
                            background: 'var(--surface-panel)',
                            border: '1px solid var(--border-input)',
                            borderRadius: '8px',
                            color: 'var(--text-strong)',
                            padding: '11px 14px',
                            fontSize: '14px',
                          }}
                        />
                      </div>
                    </div>

                    {/* Section Selector */}
                    <div>
                      <label style={{ display: 'block', fontSize: '12px', color: 'var(--text-secondary)', fontWeight: 600, marginBottom: '6px' }}>
                        Section *
                      </label>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '8px' }}>
                        <button
                          type="button"
                          onClick={() => {
                            setServiceFormSection('women');
                            const first = serviceCategories.find((c) => c.gender === 'women' || c.gender === 'unisex');
                            if (first) setServiceForm((prev) => ({ ...prev, categoryId: first.id }));
                          }}
                          style={{
                            padding: '9px 12px',
                            borderRadius: '8px',
                            border: serviceFormSection === 'women' ? '2px solid #EC4899' : '1px solid var(--border-input)',
                            background: serviceFormSection === 'women' ? 'rgba(236,72,153,0.18)' : 'var(--surface-panel)',
                            color: serviceFormSection === 'women' ? 'var(--semantic-pink)' : 'var(--text-secondary)',
                            fontSize: '12.5px',
                            fontWeight: 700,
                            cursor: 'pointer',
                          }}
                        >
                          👩 Women
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setServiceFormSection('men');
                            const first = serviceCategories.find((c) => c.gender === 'men' || c.gender === 'unisex');
                            if (first) setServiceForm((prev) => ({ ...prev, categoryId: first.id }));
                          }}
                          style={{
                            padding: '9px 12px',
                            borderRadius: '8px',
                            border: serviceFormSection === 'men' ? '2px solid #3B82F6' : '1px solid var(--border-input)',
                            background: serviceFormSection === 'men' ? 'rgba(59,130,246,0.18)' : 'var(--surface-panel)',
                            color: serviceFormSection === 'men' ? 'var(--semantic-blue)' : 'var(--text-secondary)',
                            fontSize: '12.5px',
                            fontWeight: 700,
                            cursor: 'pointer',
                          }}
                        >
                          🧔 Men
                        </button>
                        <button
                          type="button"
                          onClick={() => setServiceFormSection('unisex')}
                          style={{
                            padding: '9px 12px',
                            borderRadius: '8px',
                            border: serviceFormSection === 'unisex' ? '2px solid var(--gold-400)' : '1px solid var(--border-input)',
                            background: serviceFormSection === 'unisex' ? 'rgba(212,175,55,0.18)' : 'var(--surface-panel)',
                            color: serviceFormSection === 'unisex' ? 'var(--text-accent)' : 'var(--text-secondary)',
                            fontSize: '12.5px',
                            fontWeight: 700,
                            cursor: 'pointer',
                          }}
                        >
                          🔄 Unisex / All
                        </button>
                      </div>
                    </div>

                    {/* Category Selector */}
                    <div>
                      <label style={{ display: 'block', fontSize: '12px', color: 'var(--text-secondary)', fontWeight: 600, marginBottom: '4px' }}>
                        Category *
                      </label>
                      <select
                        value={serviceForm.categoryId}
                        onChange={(e) => setServiceForm({ ...serviceForm, categoryId: e.target.value })}
                        style={{
                          width: '100%',
                          background: 'var(--surface-panel)',
                          border: '1px solid var(--border-input)',
                          borderRadius: '8px',
                          color: 'var(--text-strong)',
                          padding: '11px 14px',
                          fontSize: '13px',
                        }}
                      >
                        <option value="">Select Category</option>
                        {serviceCategories
                          .filter((cat) => {
                            if (serviceFormSection === 'unisex') return true;
                            return cat.gender === serviceFormSection || cat.gender === 'unisex';
                          })
                          .map((cat) => (
                            <option key={cat.id} value={cat.id}>
                              {cat.gender === 'men' ? '🧔 ' : cat.gender === 'women' ? '👩 ' : '🔄 '}
                              {cat.name} ({cat.gender || 'unisex'})
                            </option>
                          ))}
                      </select>
                    </div>

                    {/* Description */}
                    <div>
                      <label style={{ display: 'block', fontSize: '12px', color: 'var(--text-secondary)', fontWeight: 600, marginBottom: '4px' }}>
                        Description (optional)
                      </label>
                      <textarea
                        rows={2}
                        placeholder="Brief description of the service"
                        value={serviceForm.description}
                        onChange={(e) => setServiceForm({ ...serviceForm, description: e.target.value })}
                        style={{
                          width: '100%',
                          background: 'var(--surface-panel)',
                          border: '1px solid var(--border-input)',
                          borderRadius: '8px',
                          color: 'var(--text-strong)',
                          padding: '11px 14px',
                          fontSize: '13px',
                          resize: 'none',
                        }}
                      />
                    </div>

                    {/* Service Photo Upload from System */}
                    <div>
                      <label style={{ display: 'block', fontSize: '12px', color: 'var(--text-secondary)', fontWeight: 600, marginBottom: '6px' }}>
                        Service Photo (Upload from System)
                      </label>
                      <input
                        type="file"
                        ref={serviceFileInputRef}
                        accept="image/*"
                        onChange={handleServiceImageUpload}
                        style={{ display: 'none' }}
                      />
                      <div
                        style={{
                          background: 'var(--surface-panel)',
                          border: '1px dashed rgba(212, 175, 55, 0.4)',
                          borderRadius: '8px',
                          padding: '12px',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '12px',
                        }}
                      >
                        <div
                          style={{
                            width: '64px',
                            height: '64px',
                            borderRadius: '8px',
                            overflow: 'hidden',
                            background: 'var(--surface-elevated)',
                            flexShrink: 0,
                            border: '1px solid var(--border-input)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                          }}
                        >
                          {serviceForm.image ? (
                            <img
                              src={serviceForm.image}
                              alt="Preview"
                              style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                            />
                          ) : (
                            <span style={{ fontSize: '24px', opacity: 0.5 }}>📷</span>
                          )}
                        </div>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                            <button
                              type="button"
                              onClick={() => serviceFileInputRef.current?.click()}
                              disabled={uploadingServiceImage}
                              style={{
                                background: 'rgba(212, 175, 55, 0.2)',
                                border: '1px solid var(--gold-500)',
                                color: 'var(--gold-400)',
                                padding: '7px 14px',
                                borderRadius: '6px',
                                fontSize: '12px',
                                fontWeight: 700,
                                cursor: uploadingServiceImage ? 'not-allowed' : 'pointer',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '6px',
                              }}
                            >
                              {uploadingServiceImage ? '⏳ Uploading...' : '📁 Choose Image from System'}
                            </button>
                            {serviceForm.image && (
                              <button
                                type="button"
                                onClick={() => setServiceForm((prev) => ({ ...prev, image: '' }))}
                                style={{
                                  background: 'rgba(239, 68, 68, 0.15)',
                                  border: '1px solid rgba(239, 68, 68, 0.4)',
                                  color: '#F87171',
                                  padding: '7px 12px',
                                  borderRadius: '6px',
                                  fontSize: '12px',
                                  fontWeight: 600,
                                  cursor: 'pointer',
                                }}
                              >
                                ✕ Remove
                              </button>
                            )}
                          </div>
                          <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '4px' }}>
                            {serviceForm.image ? 'Image selected. Changes will save on update.' : 'Supports JPG, PNG, WebP or SVG from your system'}
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Action Buttons */}
                    <div style={{ display: 'flex', gap: '10px', marginTop: '6px' }}>
                      <button
                        type="button"
                        onClick={() => setServiceFormMode('list')}
                        style={{
                          flex: 1,
                          background: 'var(--surface-pill)',
                          border: '1px solid var(--border-input)',
                          color: 'var(--text-secondary)',
                          padding: '12px',
                          borderRadius: '8px',
                          fontSize: '13px',
                          fontWeight: 600,
                          cursor: 'pointer',
                        }}
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={handleSaveService}
                        disabled={savingService}
                        style={{
                          flex: 1,
                          background: savingService ? 'rgba(212,175,55,0.3)' : 'var(--gold-400)',
                          border: 'none',
                          color: '#0A0D14',
                          padding: '12px',
                          borderRadius: '8px',
                          fontSize: '13px',
                          fontWeight: 700,
                          cursor: savingService ? 'not-allowed' : 'pointer',
                        }}
                      >
                        {savingService ? 'Saving...' : serviceFormMode === 'add' ? '+ Add Service' : '💾 Update Service'}
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
      {/* ═══════════════════════════════════════════════════════════════
          REPRINT PREVIOUS BILLS MODAL
         ═══════════════════════════════════════════════════════════════ */}
      {showReprintModal && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0, 0, 0, 0.85)',
            backdropFilter: 'blur(8px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 9999,
            padding: '16px',
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowReprintModal(false);
          }}
        >
          <div
            style={{
              background: 'var(--surface-modal-dark)',
              border: '1px solid rgba(212, 175, 55, 0.35)',
              borderRadius: '16px',
              maxWidth: '880px',
              width: '100%',
              maxHeight: '92vh',
              display: 'flex',
              flexDirection: 'column',
              boxShadow: 'var(--shadow-lg)',
              overflow: 'hidden',
            }}
          >
            {/* Modal Header */}
            <div
              style={{
                padding: '20px 24px',
                borderBottom: '1px solid var(--border-subtle-line)',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                background: 'var(--surface-modal)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <span style={{ fontSize: '24px' }}>🧾</span>
                <div>
                  <h2 style={{ fontSize: '18px', fontWeight: 800, margin: 0, color: 'var(--text-strong)' }}>
                    Reprint Previous Bills &amp; Invoices
                  </h2>
                  <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '2px' }}>
                    Lookup past salon bills to reprint 58mm thermal receipts or send digital WhatsApp bills
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowReprintModal(false)}
                style={{
                  background: 'var(--surface-pill)',
                  border: '1px solid var(--border-input)',
                  color: 'var(--text-soft)',
                  borderRadius: '8px',
                  width: '34px',
                  height: '34px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  fontSize: '16px',
                }}
              >
                ✕
              </button>
            </div>

            {/* Notice Banner */}
            {reprintNotice && (
              <div
                style={{
                  background: 'rgba(34, 197, 94, 0.15)',
                  borderBottom: '1px solid #22C55E',
                  color: '#4ADE80',
                  padding: '10px 24px',
                  fontSize: '13px',
                  fontWeight: 600,
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                }}
              >
                <span>ℹ️</span>
                <span>{reprintNotice}</span>
              </div>
            )}

            {/* Search & Filter Bar */}
            <div
              style={{
                padding: '16px 24px',
                borderBottom: '1px solid var(--border-subtle-line)',
                background: 'var(--surface-input)',
                display: 'flex',
                gap: '12px',
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <div style={{ position: 'relative', flex: 1, minWidth: '240px' }}>
                <span style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }}>
                  🔍
                </span>
                <input
                  type="text"
                  placeholder="Search by Bill #, Customer Name, or Phone..."
                  value={reprintSearch}
                  onChange={(e) => {
                    const val = e.target.value;
                    setReprintSearch(val);
                    openReprintModal(val);
                  }}
                  style={{
                    width: '100%',
                    background: 'var(--surface-panel)',
                    border: '1px solid rgba(212, 175, 55, 0.25)',
                    borderRadius: '8px',
                    padding: '10px 14px 10px 36px',
                    color: 'var(--text-strong)',
                    fontSize: '13px',
                    outline: 'none',
                  }}
                />
              </div>

              {/* Filter Tabs */}
              <div style={{ display: 'flex', gap: '6px' }}>
                {(['all', 'today', 'cash', 'upi'] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setReprintFilter(tab)}
                    style={{
                      background: reprintFilter === tab ? 'rgba(212, 175, 55, 0.2)' : 'var(--surface-pill)',
                      border: `1px solid ${reprintFilter === tab ? 'var(--gold-400)' : 'var(--border-input)'}`,
                      color: reprintFilter === tab ? 'var(--text-accent)' : 'var(--text-soft)',
                      padding: '6px 14px',
                      borderRadius: '6px',
                      fontSize: '12px',
                      fontWeight: reprintFilter === tab ? 700 : 500,
                      cursor: 'pointer',
                      textTransform: 'capitalize',
                    }}
                  >
                    {tab === 'all' ? 'All Bills' : tab === 'today' ? "Today's Bills" : tab.toUpperCase()}
                  </button>
                ))}
              </div>
            </div>

            {/* Invoices List */}
            <div
              style={{
                flex: 1,
                overflowY: 'auto',
                padding: '20px 24px',
                display: 'flex',
                flexDirection: 'column',
                gap: '12px',
              }}
            >
              {reprintLoading ? (
                <div style={{ textAlign: 'center', padding: '40px', color: 'var(--text-muted)', fontSize: '14px' }}>
                  ⏳ Loading salon bills...
                </div>
              ) : reprintList.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '40px', color: 'var(--text-muted)' }}>
                  <div style={{ fontSize: '32px', marginBottom: '8px' }}>🧾</div>
                  <div style={{ fontSize: '15px', fontWeight: 600, color: 'var(--text-body)' }}>No bills found</div>
                  <div style={{ fontSize: '13px', marginTop: '4px' }}>
                    {reprintSearch ? `No invoices match "${reprintSearch}".` : 'No bills have been completed yet.'}
                  </div>
                </div>
              ) : (
                reprintList
                  .filter((inv) => {
                    if (reprintFilter === 'today') {
                      const todayStr = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
                      return inv.createdAt?.startsWith(todayStr);
                    }
                    if (reprintFilter === 'cash') return (inv.paymentMethod || '').toLowerCase() === 'cash';
                    if (reprintFilter === 'upi') return (inv.paymentMethod || '').toLowerCase() === 'upi';
                    return true;
                  })
                  .map((inv) => {
                    const printData = convertInvoiceToPrintData(inv);
                    const itemsSummary = printData.items.map((it) => `${it.name} (x${it.quantity})`).join(', ');

                    return (
                      <div
                        key={inv.id}
                        style={{
                          background: 'var(--surface-panel)',
                          border: '1px solid var(--border-card)',
                          borderRadius: '10px',
                          padding: '16px 18px',
                          display: 'flex',
                          flexWrap: 'wrap',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: '16px',
                          transition: 'border-color 0.15s ease',
                        }}
                      >
                        {/* Bill Info */}
                        <div style={{ flex: 1, minWidth: '260px' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px' }}>
                            <span
                              style={{
                                fontFamily: 'monospace',
                                fontWeight: 800,
                                fontSize: '13px',
                                color: 'var(--text-accent)',
                                background: 'rgba(212, 175, 55, 0.12)',
                                padding: '2px 8px',
                                borderRadius: '4px',
                              }}
                            >
                              {printData.billNo}
                            </span>
                            <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                              📅 {printData.date} • {printData.time}
                            </span>
                            {inv.chairName && (
                              <span
                                style={{
                                  fontSize: '11px',
                                  padding: '2px 8px',
                                  borderRadius: '4px',
                                  background: 'var(--surface-pill)',
                                  color: 'var(--text-soft)',
                                }}
                              >
                                🪑 {inv.chairName} ({inv.section || 'General'})
                              </span>
                            )}
                          </div>

                          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '4px' }}>
                            <span style={{ fontWeight: 700, color: 'var(--text-strong)', fontSize: '14px' }}>
                              👤 {printData.customerName}
                            </span>
                            {printData.customerPhone && (
                              <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                                📞 {printData.customerPhone}
                              </span>
                            )}
                          </div>

                          <div
                            style={{
                              fontSize: '12px',
                              color: 'var(--text-secondary)',
                              maxWidth: '450px',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              whiteSpace: 'nowrap',
                            }}
                            title={itemsSummary}
                          >
                            ✂️ {itemsSummary}
                          </div>
                        </div>

                        {/* Amount & Actions */}
                        <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                          <div style={{ textAlign: 'right' }}>
                            <div style={{ fontSize: '17px', fontWeight: 800, color: 'var(--text-strong)' }}>
                              ₹{printData.total.toLocaleString('en-IN')}
                            </div>
                            <span
                              style={{
                                fontSize: '10px',
                                textTransform: 'uppercase',
                                padding: '2px 6px',
                                borderRadius: '4px',
                                fontWeight: 700,
                                background:
                                  printData.paymentMethod === 'UPI'
                                    ? 'rgba(34, 197, 94, 0.15)'
                                    : printData.paymentMethod === 'CASH'
                                    ? 'rgba(212, 175, 55, 0.15)'
                                    : 'rgba(59, 130, 246, 0.15)',
                                color:
                                  printData.paymentMethod === 'UPI'
                                    ? '#4ADE80'
                                    : printData.paymentMethod === 'CASH'
                                    ? 'var(--gold-400)'
                                    : '#60A5FA',
                              }}
                            >
                              {printData.paymentMethod}
                            </span>
                          </div>

                          <div style={{ display: 'flex', gap: '6px' }}>
                            {/* Primary 1-Click Thermal Reprint Button */}
                            <button
                              type="button"
                              onClick={() => handleReprintInvoice(inv)}
                              style={{
                                background: 'linear-gradient(135deg, rgba(212, 175, 55, 0.25), rgba(212, 175, 55, 0.1))',
                                border: '1px solid rgba(212, 175, 55, 0.5)',
                                color: 'var(--gold-400)',
                                padding: '8px 14px',
                                borderRadius: '6px',
                                fontSize: '12px',
                                fontWeight: 700,
                                cursor: 'pointer',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '6px',
                                whiteSpace: 'nowrap',
                              }}
                              title="Print directly to paired 58mm thermal billing printer"
                            >
                              <span>🖨️</span>
                              <span>Reprint Bill</span>
                            </button>

                            {/* Preview & Print */}
                            <button
                              type="button"
                              onClick={() => setPreviewBill(printData)}
                              style={{
                                background: 'var(--surface-pill)',
                                border: '1px solid var(--border-input)',
                                color: 'var(--text-soft)',
                                padding: '8px 10px',
                                borderRadius: '6px',
                                fontSize: '12px',
                                cursor: 'pointer',
                              }}
                              title="Preview formatted receipt"
                            >
                              👁️
                            </button>

                            {/* WhatsApp Button */}
                            {printData.customerPhone && (
                              <button
                                type="button"
                                onClick={() => handleWhatsAppPreviousBill(inv)}
                                style={{
                                  background: 'rgba(34, 197, 94, 0.15)',
                                  border: '1px solid rgba(34, 197, 94, 0.35)',
                                  color: 'var(--semantic-green)',
                                  padding: '8px 10px',
                                  borderRadius: '6px',
                                  fontSize: '12px',
                                  cursor: 'pointer',
                                }}
                                title="Send digital duplicate bill via WhatsApp"
                              >
                                💬
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })
              )}
            </div>

            {/* Modal Footer */}
            <div
              style={{
                padding: '14px 24px',
                borderTop: '1px solid var(--border-subtle-line)',
                background: 'var(--surface-modal)',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                💡 Tip: Reprinting sends ESC/POS command directly to EZO 58mm printer with no duplicate charges.
              </div>
              <button
                type="button"
                onClick={() => setShowReprintModal(false)}
                style={{
                  background: 'var(--surface-pill)',
                  border: '1px solid var(--border-input)',
                  color: 'var(--text-strong)',
                  padding: '8px 18px',
                  borderRadius: '6px',
                  fontSize: '12px',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════════
          RECEIPT PREVIEW & DIRECT PRINT MODAL
         ═══════════════════════════════════════════════════════════════ */}
      {previewBill && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0, 0, 0, 0.88)',
            backdropFilter: 'blur(8px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 10000,
            padding: '16px',
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget) setPreviewBill(null);
          }}
        >
          <div
            style={{
              background: '#FFF',
              color: '#000',
              borderRadius: '8px',
              maxWidth: '380px',
              width: '100%',
              padding: '24px 20px',
              boxShadow: '0 20px 50px rgba(0, 0, 0, 0.8)',
              fontFamily: "'Courier New', Courier, monospace",
              fontSize: '12px',
              lineHeight: 1.4,
            }}
          >
            {/* 58mm Thermal Receipt Layout Preview */}
            <div style={{ textAlign: 'center', borderBottom: '1px dashed #000', paddingBottom: '12px', marginBottom: '12px' }}>
              <div style={{ fontWeight: 900, fontSize: '16px', letterSpacing: '1px' }}>HAIR MART</div>
              <div style={{ fontSize: '11px', fontWeight: 700 }}>UNISEX FAMILY SALON</div>
              <div style={{ fontSize: '10px' }}>Near Vishal Mart, Surathkal</div>
              <div style={{ fontSize: '10px' }}>Tel: 0824-4060938 | Mob: 8660549348</div>
              <div style={{ fontSize: '10px', marginTop: '4px', fontWeight: 800 }}>*** DUPLICATE / REPRINT ***</div>
            </div>

            <div style={{ fontSize: '11px', marginBottom: '10px' }}>
              <div><b>Bill No:</b> {previewBill.billNo}</div>
              <div><b>Date:</b> {previewBill.date} {previewBill.time}</div>
              <div><b>Customer:</b> {previewBill.customerName}</div>
              {previewBill.customerPhone && <div><b>Phone:</b> {previewBill.customerPhone}</div>}
            </div>

            <div style={{ borderTop: '1px dashed #000', borderBottom: '1px dashed #000', padding: '8px 0', marginBottom: '10px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 800, marginBottom: '4px' }}>
                <span>Item</span>
                <span>Qty x Rate = Amt</span>
              </div>
              {previewBill.items.map((it, idx) => (
                <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', marginBottom: '3px' }}>
                  <span style={{ maxWidth: '180px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{it.name}</span>
                  <span>{it.quantity} x {it.price} = ₹{it.quantity * it.price}</span>
                </div>
              ))}
            </div>

            <div style={{ fontSize: '11px', marginBottom: '12px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>Subtotal:</span>
                <span>₹{previewBill.subtotal}</span>
              </div>
              {previewBill.discount > 0 && (
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>Discount:</span>
                  <span>-₹{previewBill.discount}</span>
                </div>
              )}
              {previewBill.tax && previewBill.tax > 0 && (
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>GST{previewBill.taxRate ? ` (${previewBill.taxRate}%)` : ''}:</span>
                  <span>+₹{previewBill.tax}</span>
                </div>
              )}
              <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 900, fontSize: '14px', borderTop: '1px dashed #000', paddingTop: '6px', marginTop: '6px' }}>
                <span>TOTAL AMOUNT:</span>
                <span>₹{previewBill.total}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '4px' }}>
                <span>Payment Mode:</span>
                <span style={{ fontWeight: 700 }}>{previewBill.paymentMethod}</span>
              </div>
            </div>

            {/* Dynamic UPI Payment QR Code (Accurately extracted from Hair Mart EZO receipt) */}
            <div style={{ textAlign: 'center', borderTop: '1px dashed #000', paddingTop: '10px', marginTop: '10px' }}>
              <div style={{ fontSize: '10px', fontWeight: 800 }}>Thank You! Visit Again!</div>
              <div style={{ fontSize: '9px', color: '#666' }}>Powered by Ezo</div>
              <div
                style={{ display: 'flex', justifyContent: 'center', margin: '8px 0 4px' }}
                dangerouslySetInnerHTML={{
                  __html: generateQrSvg(
                    generateHairMartUpiUrl(previewBill.total, previewBill.billNo),
                    130
                  ),
                }}
              />
              <div style={{ fontWeight: 900, fontSize: '12px', letterSpacing: '0.3px' }}>
                Scan To Pay Rs. {previewBill.total} /-
              </div>
              <div style={{ fontSize: '9px', color: '#666', marginTop: '2px' }}>
                UPI: {HAIR_MART_UPI_VPA} (Hair Mart Unisex Salon)
              </div>
            </div>

            <div style={{ textAlign: 'center', borderTop: '1px dashed #000', paddingTop: '10px', marginTop: '10px', fontSize: '10px' }}>
              <div>Thank You for Visiting Hair Mart!</div>
              <div>Look Stylish. Feel Confident. ✨</div>
              <div>Follow us on Instagram: @hairmart</div>
            </div>

            {/* Print & Close Actions */}
            <div style={{ display: 'flex', gap: '8px', marginTop: '16px' }}>
              <button
                type="button"
                onClick={() => {
                  handleReprintInvoice(previewBill);
                  setPreviewBill(null);
                }}
                style={{
                  flex: 1,
                  background: '#000',
                  color: '#FFF',
                  border: 'none',
                  padding: '10px',
                  borderRadius: '6px',
                  fontWeight: 700,
                  fontSize: '12px',
                  cursor: 'pointer',
                }}
              >
                🖨️ Print Now (58mm)
              </button>
              <button
                type="button"
                onClick={() => setPreviewBill(null)}
                style={{
                  background: '#E2E8F0',
                  color: '#000',
                  border: 'none',
                  padding: '10px 14px',
                  borderRadius: '6px',
                  fontWeight: 600,
                  fontSize: '12px',
                  cursor: 'pointer',
                }}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════════
          END OF DAY (EOD) OWNER WHATSAPP REPORT MODAL (9035959286)
         ═══════════════════════════════════════════════════════════════ */}
      {showEodModal && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0, 0, 0, 0.85)',
            backdropFilter: 'blur(8px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 10000,
            padding: '16px',
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowEodModal(false);
          }}
        >
          <div
            style={{
              background: 'var(--surface-panel)',
              border: '1px solid rgba(212, 175, 55, 0.35)',
              borderRadius: '14px',
              maxWidth: '680px',
              width: '100%',
              maxHeight: '92vh',
              display: 'flex',
              flexDirection: 'column',
              boxShadow: 'var(--shadow-lg)',
              overflow: 'hidden',
            }}
          >
            {/* Modal Header */}
            <div
              style={{
                padding: '18px 24px',
                borderBottom: '1px solid var(--border-subtle-line)',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                background: 'var(--surface-modal)',
              }}
            >
              <div>
                <h3
                  style={{
                    margin: 0,
                    fontSize: '17px',
                    fontWeight: 800,
                    color: 'var(--text-strong)',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    flexWrap: 'wrap',
                  }}
                >
                  <span>📲</span>
                  <span>Bills &amp; EOD WhatsApp Report</span>
                  <span
                    style={{
                      background: 'rgba(34, 197, 94, 0.2)',
                      color: 'var(--semantic-green)',
                      border: '1px solid rgba(34, 197, 94, 0.4)',
                      padding: '2px 8px',
                      borderRadius: '12px',
                      fontSize: '11px',
                      fontWeight: 700,
                    }}
                  >
                    Owner: 9035959286
                  </span>
                </h3>
                <p style={{ margin: '4px 0 0', fontSize: '12px', color: 'var(--text-muted)' }}>
                  Audit summary of bills register, payment split &amp; attendance for any date or custom range.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowEodModal(false)}
                style={{
                  background: 'none',
                  border: 'none',
                  color: 'var(--text-dim)',
                  fontSize: '22px',
                  cursor: 'pointer',
                  padding: '4px',
                  lineHeight: 1,
                }}
              >
                ✕
              </button>
            </div>

            {/* Modal Content */}
            <div style={{ padding: '20px 24px', overflowY: 'auto', flex: 1 }}>
              {/* Date / Range Filter Toolbar */}
              <div
                style={{
                  background: 'var(--surface-subtle)',
                  border: '1px solid var(--border-subtle-line)',
                  borderRadius: '10px',
                  padding: '10px 14px',
                  marginBottom: '16px',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '10px',
                    flexWrap: 'wrap',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                    <span
                      style={{
                        fontSize: '11px',
                        fontWeight: 700,
                        color: 'var(--text-accent)',
                        textTransform: 'uppercase',
                        letterSpacing: '0.04em',
                        marginRight: '2px',
                      }}
                    >
                      📅 Report Date:
                    </span>
                    <button
                      type="button"
                      onClick={() => handleEodPeriodChange('today')}
                      style={{
                        padding: '5px 12px',
                        borderRadius: '6px',
                        fontSize: '11.5px',
                        fontWeight: 600,
                        cursor: 'pointer',
                        background: eodPeriodMode === 'today' ? 'rgba(34, 197, 94, 0.2)' : 'var(--surface-pill)',
                        color: eodPeriodMode === 'today' ? 'var(--semantic-green)' : 'var(--text-secondary)',
                        border: eodPeriodMode === 'today' ? '1px solid rgba(34, 197, 94, 0.5)' : '1px solid var(--border-input)',
                        transition: 'all 0.15s ease',
                      }}
                    >
                      Today
                    </button>
                    <button
                      type="button"
                      onClick={() => handleEodPeriodChange('yesterday')}
                      style={{
                        padding: '5px 12px',
                        borderRadius: '6px',
                        fontSize: '11.5px',
                        fontWeight: 600,
                        cursor: 'pointer',
                        background: eodPeriodMode === 'yesterday' ? 'rgba(34, 197, 94, 0.2)' : 'var(--surface-pill)',
                        color: eodPeriodMode === 'yesterday' ? 'var(--semantic-green)' : 'var(--text-secondary)',
                        border: eodPeriodMode === 'yesterday' ? '1px solid rgba(34, 197, 94, 0.5)' : '1px solid var(--border-input)',
                        transition: 'all 0.15s ease',
                      }}
                    >
                      Yesterday
                    </button>
                    <button
                      type="button"
                      onClick={() => handleEodPeriodChange('custom')}
                      style={{
                        padding: '5px 12px',
                        borderRadius: '6px',
                        fontSize: '11.5px',
                        fontWeight: 600,
                        cursor: 'pointer',
                        background: eodPeriodMode === 'custom' ? 'rgba(212, 175, 55, 0.2)' : 'var(--surface-pill)',
                        color: eodPeriodMode === 'custom' ? 'var(--text-accent)' : 'var(--text-secondary)',
                        border: eodPeriodMode === 'custom' ? '1px solid rgba(212, 175, 55, 0.5)' : '1px solid var(--border-input)',
                        transition: 'all 0.15s ease',
                      }}
                    >
                      🗓️ Custom Date / Range
                    </button>
                  </div>

                  {eodData && (
                    <div style={{ fontSize: '11.5px', color: 'var(--text-soft)', fontWeight: 600 }}>
                      Selected: <span style={{ color: 'var(--text-accent)' }}>{eodData.dateStr}</span>
                    </div>
                  )}
                </div>

                {/* Custom Date Pickers */}
                {eodPeriodMode === 'custom' && (
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '10px',
                      marginTop: '10px',
                      paddingTop: '10px',
                      borderTop: '1px solid var(--border-subtle-line)',
                      flexWrap: 'wrap',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <label style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>From:</label>
                      <input
                        type="date"
                        value={eodStartDate}
                        onChange={(e) => setEodStartDate(e.target.value)}
                        style={{
                          background: 'var(--surface-input-alt)',
                          border: '1px solid rgba(212, 175, 55, 0.3)',
                          borderRadius: '6px',
                          color: 'var(--text-strong)',
                          padding: '5px 8px',
                          fontSize: '12px',
                          outline: 'none',
                        }}
                      />
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <label style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>To:</label>
                      <input
                        type="date"
                        value={eodEndDate}
                        onChange={(e) => setEodEndDate(e.target.value)}
                        style={{
                          background: 'var(--surface-input-alt)',
                          border: '1px solid rgba(212, 175, 55, 0.3)',
                          borderRadius: '6px',
                          color: 'var(--text-strong)',
                          padding: '5px 8px',
                          fontSize: '12px',
                          outline: 'none',
                        }}
                      />
                    </div>
                    <button
                      type="button"
                      onClick={handleApplyCustomEodRange}
                      disabled={!eodStartDate && !eodEndDate}
                      style={{
                        background: 'var(--gold-400)',
                        color: '#0A0D14',
                        border: 'none',
                        borderRadius: '6px',
                        padding: '6px 14px',
                        fontSize: '11.5px',
                        fontWeight: 700,
                        cursor: !eodStartDate && !eodEndDate ? 'not-allowed' : 'pointer',
                        opacity: !eodStartDate && !eodEndDate ? 0.6 : 1,
                      }}
                    >
                      Load Bills
                    </button>
                    <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                      (Set same date for a single day, or two dates for a range)
                    </span>
                  </div>
                )}
              </div>

              {eodCopyNotice && (
                <div
                  style={{
                    background: 'rgba(34, 197, 94, 0.15)',
                    border: '1px solid #22C55E',
                    color: '#4ADE80',
                    padding: '10px 14px',
                    borderRadius: '8px',
                    marginBottom: '16px',
                    fontSize: '13px',
                    fontWeight: 600,
                  }}
                >
                  {eodCopyNotice}
                </div>
              )}

              {eodLoading ? (
                <div style={{ textAlign: 'center', padding: '40px 0', color: 'var(--text-muted)' }}>
                  <div style={{ fontSize: '24px', marginBottom: '8px' }}>⏳</div>
                  <div>Compiling bills register and collections...</div>
                </div>
              ) : eodData ? (
                <>
                  {/* KPI Grid */}
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))',
                      gap: '12px',
                      marginBottom: '18px',
                    }}
                  >
                    <div
                      style={{
                        background: 'rgba(212, 175, 55, 0.08)',
                        border: '1px solid rgba(212, 175, 55, 0.25)',
                        borderRadius: '10px',
                        padding: '12px',
                      }}
                    >
                      <div style={{ fontSize: '11px', color: 'var(--text-accent)', fontWeight: 600 }}>Total Revenue</div>
                      <div style={{ fontSize: '18px', fontWeight: 800, color: 'var(--text-strong)', marginTop: '2px' }}>
                        ₹{Number(eodData.totalRevenue || 0).toLocaleString('en-IN')}
                      </div>
                      <div style={{ fontSize: '10px', color: 'var(--text-muted)' }}>{eodData.totalBills} bills</div>
                    </div>

                    <div
                      style={{
                        background: 'rgba(34, 197, 94, 0.08)',
                        border: '1px solid rgba(34, 197, 94, 0.25)',
                        borderRadius: '10px',
                        padding: '12px',
                      }}
                    >
                      <div style={{ fontSize: '11px', color: 'var(--semantic-green)', fontWeight: 600 }}>💵 Cash</div>
                      <div style={{ fontSize: '18px', fontWeight: 800, color: 'var(--text-strong)', marginTop: '2px' }}>
                        ₹{Number(eodData.cashTotal || 0).toLocaleString('en-IN')}
                      </div>
                      <div style={{ fontSize: '10px', color: 'var(--text-muted)' }}>{eodData.cashCount} bills</div>
                    </div>

                    <div
                      style={{
                        background: 'rgba(59, 130, 246, 0.08)',
                        border: '1px solid rgba(59, 130, 246, 0.25)',
                        borderRadius: '10px',
                        padding: '12px',
                      }}
                    >
                      <div style={{ fontSize: '11px', color: 'var(--semantic-blue)', fontWeight: 600 }}>📱 UPI / QR</div>
                      <div style={{ fontSize: '18px', fontWeight: 800, color: 'var(--text-strong)', marginTop: '2px' }}>
                        ₹{Number(eodData.upiTotal || 0).toLocaleString('en-IN')}
                      </div>
                      <div style={{ fontSize: '10px', color: 'var(--text-muted)' }}>{eodData.upiCount} bills</div>
                    </div>

                    <div
                      style={{
                        background: 'rgba(168, 85, 247, 0.08)',
                        border: '1px solid rgba(168, 85, 247, 0.25)',
                        borderRadius: '10px',
                        padding: '12px',
                      }}
                    >
                      <div style={{ fontSize: '11px', color: 'var(--semantic-purple)', fontWeight: 600 }}>💳 Card</div>
                      <div style={{ fontSize: '18px', fontWeight: 800, color: 'var(--text-strong)', marginTop: '2px' }}>
                        ₹{Number(eodData.cardTotal || 0).toLocaleString('en-IN')}
                      </div>
                      <div style={{ fontSize: '10px', color: 'var(--text-muted)' }}>{eodData.cardCount} bills</div>
                    </div>
                  </div>

                  {/* Sections Split */}
                  <div
                    style={{
                      background: 'var(--surface-subtle)',
                      border: '1px solid var(--border-subtle-line)',
                      borderRadius: '8px',
                      padding: '10px 14px',
                      marginBottom: '16px',
                      display: 'flex',
                      justifyContent: 'space-around',
                      fontSize: '12px',
                    }}
                  >
                    <div>
                      <span style={{ color: 'var(--text-muted)' }}>Men&apos;s Section: </span>
                      <b style={{ color: 'var(--text-strong)' }}>₹{Number(eodData.menTotal || 0).toLocaleString('en-IN')}</b>
                      <span style={{ color: 'var(--text-muted)', fontSize: '11px' }}> ({eodData.menCount} bills)</span>
                    </div>
                    <div style={{ borderLeft: '1px solid var(--border-subtle-line)', paddingLeft: '14px' }}>
                      <span style={{ color: 'var(--text-muted)' }}>Women&apos;s Section: </span>
                      <b style={{ color: 'var(--text-strong)' }}>₹{Number(eodData.womenTotal || 0).toLocaleString('en-IN')}</b>
                      <span style={{ color: 'var(--text-muted)', fontSize: '11px' }}> ({eodData.womenCount} bills)</span>
                    </div>
                  </div>

                  {/* Itemized Bills Accordion / Preview */}
                  <div style={{ marginBottom: '16px' }}>
                    <div
                      style={{
                        fontSize: '12px',
                        fontWeight: 700,
                        color: 'var(--gold-400)',
                        marginBottom: '8px',
                        display: 'flex',
                        justifyContent: 'space-between',
                      }}
                    >
                      <span>📋 Bills Register ({eodData.billsList?.length || 0})</span>
                      <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                        {eodData.isMultiDay ? 'Showing all bills in range' : 'Sorted by bill time'}
                      </span>
                    </div>
                    <div
                      style={{
                        maxHeight: '160px',
                        overflowY: 'auto',
                        background: 'var(--surface-input-alt)',
                        border: '1px solid var(--border-subtle-line)',
                        borderRadius: '8px',
                        padding: '8px',
                      }}
                    >
                      {eodData.billsList && eodData.billsList.length > 0 ? (
                        eodData.billsList.map((b: any, idx: number) => (
                          <div
                            key={idx}
                            style={{
                              display: 'flex',
                              justifyContent: 'space-between',
                              alignItems: 'center',
                              padding: '6px 8px',
                              borderBottom: idx < eodData.billsList.length - 1 ? '1px solid var(--border-faint)' : 'none',
                              fontSize: '11px',
                            }}
                          >
                            <div>
                              <b style={{ color: 'var(--text-strong)' }}>#{b.billNo}</b>
                              <span style={{ color: 'var(--text-muted)', marginLeft: '6px' }}>({b.time})</span>
                              <span style={{ color: 'var(--text-soft)', marginLeft: '6px' }}>{b.customerName}</span>
                              <div style={{ color: 'var(--text-muted)', fontSize: '10px' }}>{b.services}</div>
                            </div>
                            <div style={{ textAlign: 'right' }}>
                              <b style={{ color: 'var(--text-accent)' }}>₹{b.amount}</b>
                              <div style={{ color: 'var(--text-dim)', fontSize: '10px', textTransform: 'uppercase' }}>
                                {b.paymentMethod}
                              </div>
                            </div>
                          </div>
                        ))
                      ) : (
                        <div style={{ textAlign: 'center', padding: '16px', color: 'var(--text-muted)', fontSize: '11px' }}>
                          No bills recorded for this period.
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Closing remarks input */}
                  <div>
                    <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: 'var(--text-soft)', marginBottom: '6px' }}>
                      Optional Closing Notes / Safe Handover:
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Safe cash handed over ₹8,000 to manager, all workstations cleaned."
                      value={eodClosingNotes}
                      onChange={(e) => setEodClosingNotes(e.target.value)}
                      style={{
                        width: '100%',
                        background: 'var(--surface-input-alt)',
                        border: '1px solid var(--border-input)',
                        color: 'var(--text-strong)',
                        borderRadius: '6px',
                        padding: '9px 12px',
                        fontSize: '12px',
                      }}
                    />
                  </div>
                </>
              ) : null}
            </div>

            {/* Modal Footer Actions */}
            <div
              style={{
                padding: '14px 24px',
                borderTop: '1px solid var(--border-subtle-line)',
                background: 'var(--surface-modal)',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '10px',
              }}
            >
              <button
                type="button"
                onClick={handleCopyEodReport}
                disabled={!eodData}
                style={{
                  background: 'var(--surface-pill)',
                  border: '1px solid var(--border-input)',
                  color: 'var(--text-soft)',
                  padding: '9px 16px',
                  borderRadius: '6px',
                  fontSize: '12px',
                  fontWeight: 600,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                }}
              >
                <span>📋</span>
                <span>Copy Report</span>
              </button>

              <div style={{ display: 'flex', gap: '8px' }}>
                <button
                  type="button"
                  onClick={() => setShowEodModal(false)}
                  style={{
                    background: 'transparent',
                    border: '1px solid var(--border-input)',
                    color: 'var(--text-dim)',
                    padding: '9px 16px',
                    borderRadius: '6px',
                    fontSize: '12px',
                    cursor: 'pointer',
                  }}
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={handleSendEodToOwner}
                  disabled={!eodData}
                  style={{
                    background: 'linear-gradient(135deg, #22C55E, #16A34A)',
                    border: 'none',
                    color: '#FFF',
                    padding: '9px 20px',
                    borderRadius: '6px',
                    fontSize: '12px',
                    fontWeight: 700,
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    boxShadow: '0 4px 12px rgba(34, 197, 94, 0.35)',
                  }}
                >
                  <span>📲</span>
                  <span>Send to WhatsApp (9035959286)</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
