import {
  ChefHat,
  LayoutDashboard,
  Truck,
  ClipboardList,
  Boxes,
  Pizza,
  ShoppingBag,
  Trash2,
  Scale,
  Bell,
  ChartNoAxesCombined,
} from 'lucide-react'
import { POS, Board, Settings } from './pages/Service.jsx'
import Analytics from './pages/Analytics.jsx'
import { Monitor, Settings2, BookOpen, Flame } from 'lucide-react'
import Overview from './pages/Overview.jsx'
import Orders from './pages/Orders.jsx'
import MenuRecipes from './pages/MenuRecipes.jsx'
import Inventory from './pages/Inventory.jsx'
import Suppliers from './pages/Suppliers.jsx'
import Purchases from './pages/Purchases.jsx'
import Preparation from './pages/Preparation.jsx'
import Waste from './pages/Waste.jsx'
import StockCounts from './pages/StockCounts.jsx'
import Reports from './pages/Reports.jsx'
export const navigation = {
  overview: { title: 'Overview', icon: LayoutDashboard, component: Overview, action: 'order' },
  pos: { title: 'Point of sale', icon: Monitor, component: POS },
  orders: { title: 'Live orders', icon: ShoppingBag, component: Board, action: 'order' },
  kitchen: { title: 'Kitchen display', icon: Flame, component: Board },
  menu: { title: 'Menu management', icon: Pizza, component: MenuRecipes, action: 'recipe' },
  inventory: { title: 'Inventory', icon: Boxes, component: Inventory, action: 'count' },
  recipes: { title: 'Recipes', icon: BookOpen, component: MenuRecipes, action: 'recipe' },
  waste: { title: 'Food waste', icon: Trash2, component: Waste, action: 'waste' },
  analytics: { title: 'Analytics', icon: ChartNoAxesCombined, component: Analytics },
  settings: { title: 'Settings', icon: Settings2, component: Settings },
  history: { title: 'Order history', icon: ShoppingBag, component: Orders, action: 'order' },

  suppliers: { title: 'Suppliers', icon: Truck, component: Suppliers, action: 'supplier' },
  purchases: { title: 'Purchases', icon: ClipboardList, component: Purchases, action: 'purchase' },
  preparation: { title: 'Food preparation', icon: ChefHat, component: Preparation, action: 'batch' },

  counts: { title: 'Stock counts', icon: Scale, component: StockCounts, action: 'count' },
  alerts: { title: 'Low stock', icon: Bell, component: Inventory, action: 'purchase' },
  reports: { title: 'Movements', icon: ChartNoAxesCombined, component: Reports, action: 'order' },
}
