from django.apps import AppConfig


class InventoryConfig(AppConfig):
    default_auto_field = 'django.db.models.BigAutoField'
    name = 'inventory'
    verbose_name = 'Pharmacy Inventory & Pricing'

    def ready(self):
        from .models import ensure_inventory_tables

        ensure_inventory_tables()
