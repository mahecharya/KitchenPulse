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
  orders: { title: 'Orders', icon: ShoppingBag, component: Orders, action: 'order' },
  menu: { title: 'Menu & recipes', icon: Pizza, component: MenuRecipes, action: 'recipe' },
  inventory: { title: 'Inventory', icon: Boxes, component: Inventory, action: 'count' },
  suppliers: { title: 'Suppliers', icon: Truck, component: Suppliers, action: 'supplier' },
  purchases: { title: 'Purchases', icon: ClipboardList, component: Purchases, action: 'purchase' },
  preparation: { title: 'Food preparation', icon: ChefHat, component: Preparation, action: 'batch' },
  waste: { title: 'Waste log', icon: Trash2, component: Waste, action: 'waste' },
  counts: { title: 'Stock counts', icon: Scale, component: StockCounts, action: 'count' },
  alerts: { title: 'Low stock', icon: Bell, component: Inventory, action: 'purchase' },
  reports: { title: 'Reports', icon: ChartNoAxesCombined, component: Reports, action: 'order' },
}
