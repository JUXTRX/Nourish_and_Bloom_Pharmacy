"""Django Admin configuration for managing products and internal price positioning."""
import time
from django.contrib import admin
from .models import InternalPricing, Product
from .pricing import compute_in_store_list_price, generate_safe_id


class InternalPricingInline(admin.StackedInline):
    model = InternalPricing
    can_delete = False
    extra = 0
    fields = (
        'register_price',
        'register_cost',
        'goodlife_price',
        'pharmaplus_price',
        'system_price',
        'in_store_list_price',
        'indicative_margin_pct',
        'margin_risk',
        'source',
        'guidance_note',
    )


@admin.register(Product)
class ProductAdmin(admin.ModelAdmin):
    list_display = (
        'name',
        'brand',
        'category',
        'dosage_or_size',
        'price',
        'stock',
        'requires_prescription',
        'active',
        'origin',
    )
    list_filter = ('category', 'active', 'requires_prescription', 'origin')
    search_fields = ('id', 'name', 'brand', 'dosage_or_size')
    list_editable = ('price', 'stock', 'active')
    list_per_page = 50
    inlines = [InternalPricingInline]
    readonly_fields = ('created_at', 'updated_at')
    actions = ['mark_active', 'mark_hidden']

    @admin.action(description='Mark selected items active on storefront')
    def mark_active(self, request, queryset):
        queryset.update(active=True, updated_at=int(time.time() * 1000))

    @admin.action(description='Hide selected items from storefront')
    def mark_hidden(self, request, queryset):
        queryset.update(active=False, updated_at=int(time.time() * 1000))

    def save_model(self, request, obj, form, change):
        now = int(time.time() * 1000)
        if not obj.id:
            obj.id = generate_safe_id('prod')
        if not obj.created_at:
            obj.created_at = now
        obj.updated_at = now
        super().save_model(request, obj, form, change)

        InternalPricing.objects.update_or_create(
            product=obj,
            defaults={
                'system_price': obj.price,
                'in_store_list_price': compute_in_store_list_price(obj.price),
                'source': 'estimate',
                'guidance_note': 'Updated via Django Admin dashboard.',
            },
        )


@admin.register(InternalPricing)
class InternalPricingAdmin(admin.ModelAdmin):
    list_display = (
        'product',
        'system_price',
        'in_store_list_price',
        'register_cost',
        'goodlife_price',
        'pharmaplus_price',
        'indicative_margin_pct',
        'margin_risk',
    )
    list_filter = ('margin_risk', 'source')
    search_fields = ('product__name', 'product__brand', 'product__id')
    list_per_page = 50
