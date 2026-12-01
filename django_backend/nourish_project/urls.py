from django.contrib import admin
from django.urls import include, path

admin.site.site_header = 'Nourish & Bloom Pharmacy Admin'
admin.site.site_title = 'Nourish & Bloom Inventory'
admin.site.index_title = 'Dispensary Catalog & Price Positioning'

urlpatterns = [
    path('admin/', admin.site.urls),
    path('api/', include('inventory.urls')),
]
