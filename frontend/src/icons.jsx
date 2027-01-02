import {
  BadgeCheck, Banknote, Boxes, Building2, Check, ChevronDown, ChevronLeft, ChevronRight, CircleAlert, Cloud, CloudDrizzle, CloudFog, CloudLightning, CloudRain,
  CloudSnow, CloudSun, Eye, EyeOff, Factory, FlaskConical, Flag, Handshake, HeartHandshake, Heart, Hotel, House, Landmark, Languages, LayoutDashboard, ListFilter,
  LocateFixed, LogOut, MapPin, Maximize, Maximize2, Menu, MessageCircle, Microscope, Milk, Minimize2, Minus, Moon, Package, Plus, Refrigerator, Rotate3d, RotateCcw, Scale, Search, Send, Settings, Ship,
  ShoppingBag, ShoppingBasket, Snowflake, Sprout, Star, Stethoscope, Store, Sun, Tractor, Trees, TrendingUp, Truck, UserRound, Users, Warehouse, Wheat, X,
} from 'lucide-react'

const ICONS = {
  verified: BadgeCheck, check: Check, down: ChevronDown, left: ChevronLeft, right: ChevronRight, alert: CircleAlert, flag: Flag, heart: Heart, home: House,
  filter: ListFilter, eye: Eye, eyeOff: EyeOff, locate: LocateFixed, pin: MapPin, india: Maximize, expand: Maximize2, minimize: Minimize2, menu: Menu, chat: MessageCircle, minus: Minus, plus: Plus, undo: RotateCcw, turn: Rotate3d,
  search: Search, send: Send, star: Star, trend: TrendingUp, user: UserRound, close: X, market: Store, dashboard: LayoutDashboard, settings: Settings, language: Languages, logout: LogOut,
  farmer: Sprout, fpo: Users, shg: HeartHandshake, pacs: Landmark, cooperative: Handshake, dairy: Milk, cluster: Wheat, processing: Factory, cold_storage: Snowflake,
  collection: Package, testing: Microscope, soil_testing: FlaskConical, mandi: Scale, transport: Truck, credit: Banknote, aggregator: ShoppingBasket, trader: Boxes,
  wholesaler: Warehouse, retailer: Store, exporter: Ship, input_supplier: Tractor, hotel: Hotel, institution: Building2,
  veterinary: Stethoscope, nursery: Trees,
  harvest: Sprout, storage: Snowflake, buyer: ShoppingBag,
  godown: Warehouse, milk_chilling: Refrigerator, drying: Sun, grading: Package, machine_hire: Tractor, space: Truck, load: Package,
  sun: Sun, moon: Moon, partly: CloudSun, cloud: Cloud, fog: CloudFog, drizzle: CloudDrizzle, rain: CloudRain, snow: CloudSnow, storm: CloudLightning,
}

/** Every icon on the site: one set, one weight. Decorative by default; pair it with words. */
export function Icon({ name, size = 20, className }) {
  const Shape = ICONS[name] ?? MapPin
  return <Shape size={size} strokeWidth={1.9} aria-hidden="true" className={`shrink-0 ${className ?? ''}`} />
}
