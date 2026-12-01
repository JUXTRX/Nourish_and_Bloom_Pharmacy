from django.urls import path
from . import views

urlpatterns = [
    path('health', views.health, name='health'),
    path('inventory', views.public_inventory, name='public_inventory'),
    path('inventory/autocomplete', views.public_autocomplete, name='public_autocomplete'),
    path('inventory/rx', views.public_rx, name='public_rx'),
    path('inventory/decrement', views.decrement_stock, name='decrement_stock'),
    path('admin/inventory', views.admin_inventory, name='admin_inventory'),
    path('admin/inventory/item', views.admin_create_item, name='admin_create_item'),
    path('admin/inventory/import', views.admin_bulk_import, name='admin_bulk_import'),
    path('admin/inventory/bulk', views.admin_clear_bulk, name='admin_clear_bulk'),
    path('admin/inventory/export', views.admin_export, name='admin_export'),
    path(
        'admin/inventory/<str:product_id>/stock',
        views.admin_adjust_stock,
        name='admin_adjust_stock',
    ),
    path(
        'admin/inventory/<str:product_id>/visibility',
        views.admin_toggle_visibility,
        name='admin_toggle_visibility',
    ),
]
