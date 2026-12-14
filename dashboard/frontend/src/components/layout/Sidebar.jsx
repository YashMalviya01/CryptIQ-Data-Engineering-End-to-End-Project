import {
  Activity,
  BarChart3,
  Blocks,
  Boxes,
  ChevronLeft,
  Compass,
  Flame,
  LayoutDashboard,
  Layers3,
  X,
} from "lucide-react";
import { NavLink } from "react-router-dom";

const navigation = [
  { label: "Market Overview", to: "/", icon: LayoutDashboard, end: true },
  { label: "Coin Explorer", to: "/markets", icon: Compass },
  { label: "Market Analytics", to: "/analytics", icon: BarChart3 },
  { label: "Category Intelligence", to: "/categories", icon: Boxes },
  { label: "Exchange Intelligence", to: "/exchanges", icon: Blocks },
  { label: "Trending Coins", to: "/trending", icon: Flame },
  { label: "Pipeline Monitoring", to: "/pipeline", icon: Activity },
];

export default function Sidebar({
  collapsed,
  mobileOpen,
  onCollapse,
  onClose,
}) {
  return (
    <>
      {mobileOpen && (
        <button
          aria-label="Close navigation"
          className="sidebar-backdrop"
          onClick={onClose}
          type="button"
        />
      )}
      <aside
        aria-label="Main navigation"
        className={`sidebar${collapsed ? " sidebar--collapsed" : ""}${mobileOpen ? " sidebar--mobile-open" : ""}`}
      >
        <div className="sidebar-brand">
          <NavLink
            aria-label="CRYPTIQ home"
            className="brand-link"
            onClick={onClose}
            to="/"
          >
            <img alt="" className="brand-mark" src="/cryptiq-mark.svg" />
            <span className="brand-wordmark">CRYPT<span>IQ</span></span>
          </NavLink>
          <button
            aria-label="Close navigation"
            className="icon-button sidebar-mobile-close"
            onClick={onClose}
            type="button"
          >
            <X size={18} />
          </button>
          <button
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="icon-button sidebar-collapse"
            onClick={onCollapse}
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            type="button"
          >
            <ChevronLeft size={17} />
          </button>
        </div>

        <div className="sidebar-section-label">WORKSPACE</div>
        <nav className="sidebar-nav">
          {navigation.map(({ label, to, icon: Icon, end }) => (
            <NavLink
              aria-label={collapsed ? label : undefined}
              className={({ isActive }) =>
                `nav-link${isActive ? " nav-link--active" : ""}`
              }
              end={end}
              key={to}
              onClick={onClose}
              title={collapsed ? label : undefined}
              to={to}
            >
              <Icon aria-hidden="true" size={19} strokeWidth={1.8} />
              <span className="nav-link-label">{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-footer">
          <div className="sidebar-footer-icon">
            <Layers3 aria-hidden="true" size={17} />
          </div>
          <div className="sidebar-footer-copy">
            <span>CRYPTIQ</span>
            <small>Market intelligence</small>
          </div>
        </div>
      </aside>
    </>
  );
}
