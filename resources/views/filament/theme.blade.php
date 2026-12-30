<style>
    /* ── Bảo Châu PLLĐ Unified Theme Hook for Filament v5 ── */
    .fi-body {
        background-color: #f6f6f4 !important;
        color: #181c29 !important;
        font-variant-numeric: tabular-nums;
    }

    /* Brand Lockup (adapts cleanly to White Topbar & Dark Mobile Drawer) */
    .plld-fi-brand {
        display: inline-flex;
        align-items: center;
        gap: 10px;
        text-decoration: none;
    }
    .plld-fi-brand-logo {
        width: 35px;
        height: 35px;
        border-radius: 8px;
        object-fit: contain;
        background: #ffffff;
        padding: 2px;
        border: 1px solid #eceef3;
        flex-shrink: 0;
    }
    .plld-fi-brand-meta {
        display: flex;
        flex-direction: column;
        line-height: 1.22;
    }
    .plld-fi-brand-title {
        font-size: 14.5px;
        font-weight: 700;
        color: #181c29;
        letter-spacing: -0.015em;
        white-space: nowrap;
    }
    .plld-fi-brand-sub {
        font-size: 11.5px;
        color: #6c7486;
        font-weight: 500;
        white-space: nowrap;
    }

    /* Dark Charcoal Sidebar matching React Workspace */
    .fi-sidebar {
        background-color: #1b1e29 !important;
        border-inline-end: 1px solid rgba(255, 255, 255, 0.06) !important;
    }
    .fi-sidebar-header {
        background-color: #1b1e29 !important;
        border-bottom: 1px solid rgba(255, 255, 255, 0.06) !important;
    }
    .fi-sidebar-header .plld-fi-brand-logo {
        border-color: transparent;
    }
    .fi-sidebar-header .plld-fi-brand-title {
        color: #ffffff !important;
    }
    .fi-sidebar-header .plld-fi-brand-sub {
        color: #9ba3b8 !important;
    }
    .fi-sidebar-group-label {
        color: #788096 !important;
        font-size: 11.5px !important;
        font-weight: 700 !important;
        letter-spacing: 0.06em !important;
        text-transform: uppercase !important;
    }
    .fi-sidebar-item-btn,
    .fi-sidebar-item-button {
        border-radius: 9px !important;
        transition: background-color 0.15s ease, color 0.15s ease !important;
    }
    .fi-sidebar-item:not(.fi-active) .fi-sidebar-item-label {
        color: #a3acc0 !important;
    }
    .fi-sidebar-item:not(.fi-active) .fi-sidebar-item-icon {
        color: #8b93a7 !important;
    }
    .fi-sidebar-item:not(.fi-active) > a:hover,
    .fi-sidebar-item:not(.fi-active) .fi-sidebar-item-btn:hover,
    .fi-sidebar-item:not(.fi-active) .fi-sidebar-item-button:hover {
        background-color: rgba(255, 255, 255, 0.06) !important;
    }
    .fi-sidebar-item:not(.fi-active) > a:hover .fi-sidebar-item-label,
    .fi-sidebar-item:not(.fi-active) > a:hover .fi-sidebar-item-icon,
    .fi-sidebar-item:not(.fi-active) .fi-sidebar-item-btn:hover .fi-sidebar-item-label,
    .fi-sidebar-item:not(.fi-active) .fi-sidebar-item-btn:hover .fi-sidebar-item-icon,
    .fi-sidebar-item:not(.fi-active) .fi-sidebar-item-button:hover .fi-sidebar-item-label,
    .fi-sidebar-item:not(.fi-active) .fi-sidebar-item-button:hover .fi-sidebar-item-icon {
        color: #ffffff !important;
    }
    .fi-sidebar-item.fi-active > a,
    .fi-sidebar-item.fi-active .fi-sidebar-item-btn,
    .fi-sidebar-item.fi-active .fi-sidebar-item-button {
        background-color: #f4bc71 !important;
        box-shadow: 0 4px 14px rgba(244, 188, 113, 0.2) !important;
    }
    .fi-sidebar-item.fi-active .fi-sidebar-item-label,
    .fi-sidebar-item.fi-active .fi-sidebar-item-icon {
        color: #1b1e29 !important;
        font-weight: 600 !important;
    }

    /* Clean White Topbar & Ceramic Card Surfaces */
    .fi-topbar,
    .fi-topbar > nav {
        background-color: #ffffff !important;
        border-bottom: 1px solid #eceef3 !important;
        box-shadow: none !important;
    }
    .fi-section,
    .fi-ta-ctn,
    .fi-wi-stats-overview-stat {
        border-radius: 10px !important;
        border-color: #eceef3 !important;
        box-shadow: 0 2px 10px rgba(15, 23, 42, 0.028) !important;
    }
    .fi-header-heading {
        color: #181c29 !important;
        letter-spacing: -0.015em !important;
    }
</style>
