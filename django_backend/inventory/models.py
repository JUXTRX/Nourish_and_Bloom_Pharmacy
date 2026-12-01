"""Django ORM models mapped to the shared `data/inventory.db` SQLite tables."""
from django.db import connection, models

CATEGORY_CHOICES = [
    ('beauty', 'Beauty'),
    ('medication', 'Medication'),
    ('kids', 'Kids'),
    ('supplements', 'Supplements'),
    ('prescription', 'Prescription Rx'),
]

VALID_CATEGORIES = {c[0] for c in CATEGORY_CHOICES}


class Product(models.Model):
    """Public storefront SKU record (managed=False so Node and Django share the SQLite schema cleanly)."""

    id = models.CharField(max_length=128, primary_key=True)
    name = models.CharField(max_length=120, db_index=True)
    brand = models.CharField(max_length=80, db_index=True)
    category = models.CharField(
        max_length=32, choices=CATEGORY_CHOICES, default='medication'
    )
    description = models.TextField()
    dosage_or_size = models.CharField(max_length=80)
    price = models.FloatField()
    stock = models.IntegerField(default=0)
    requires_prescription = models.BooleanField(default=False)
    rating_avg = models.FloatField(default=5.0)
    review_count = models.IntegerField(default=0)
    image_url = models.CharField(max_length=500, null=True, blank=True)
    active = models.BooleanField(default=True)
    featured = models.BooleanField(default=False)
    origin = models.CharField(max_length=24, default='seed', db_index=True)
    created_at = models.BigIntegerField()
    updated_at = models.BigIntegerField()

    class Meta:
        db_table = 'products'
        managed = False
        ordering = ['-featured', 'created_at']

    def __str__(self) -> str:
        return f'{self.name} ({self.brand})'

    def to_public_dict(self) -> dict:
        return {
            'id': self.id,
            'name': self.name,
            'brand': self.brand,
            'category': (
                self.category if self.category in VALID_CATEGORIES else 'medication'
            ),
            'description': self.description,
            'dosageOrSize': self.dosage_or_size,
            'price': float(self.price),
            'stock': int(self.stock),
            'requiresPrescription': bool(self.requires_prescription),
            'ratingAvg': float(self.rating_avg),
            'reviewCount': int(self.review_count),
            'imageUrl': self.image_url or None,
            'active': bool(self.active),
            'featured': bool(self.featured),
        }


class InternalPricing(models.Model):
    product = models.OneToOneField(
        Product,
        on_delete=models.CASCADE,
        primary_key=True,
        db_column='product_id',
        related_name='internal_pricing',
    )
    register_price = models.FloatField(null=True, blank=True)
    register_cost = models.FloatField(null=True, blank=True)
    goodlife_price = models.FloatField(null=True, blank=True)
    pharmaplus_price = models.FloatField(null=True, blank=True)
    system_price = models.FloatField()
    in_store_list_price = models.FloatField()
    band_uplift = models.FloatField(null=True, blank=True)
    indicative_margin_pct = models.FloatField(null=True, blank=True)
    margin_risk = models.BooleanField(default=False)
    source = models.CharField(max_length=40, default='estimate')
    guidance_note = models.TextField(default='')

    class Meta:
        db_table = 'internal_pricing'
        managed = False
        verbose_name = 'Internal Price Positioning'
        verbose_name_plural = 'Internal Price Positioning'

    def __str__(self) -> str:
        return f'{self.product_id} · KES {self.system_price:,.0f}'

    def to_admin_dict(self) -> dict:
        return {
            'productId': self.product_id,
            'registerPrice': self.register_price,
            'registerCost': self.register_cost,
            'goodlifePrice': self.goodlife_price,
            'pharmaplusPrice': self.pharmaplus_price,
            'systemPrice': float(self.system_price),
            'inStoreListPrice': float(self.in_store_list_price),
            'bandUplift': self.band_uplift,
            'indicativeMarginPct': self.indicative_margin_pct,
            'marginRisk': bool(self.margin_risk),
            'source': self.source,
            'guidanceNote': self.guidance_note,
        }


def ensure_inventory_tables() -> None:
    """Create shared SQLite tables if Django starts before server.ts."""
    with connection.cursor() as cursor:
        cursor.execute(
            """
            CREATE TABLE IF NOT EXISTS products (
              id TEXT PRIMARY KEY,
              name TEXT NOT NULL,
              brand TEXT NOT NULL,
              category TEXT NOT NULL,
              description TEXT NOT NULL,
              dosage_or_size TEXT NOT NULL,
              price REAL NOT NULL,
              stock INTEGER NOT NULL,
              requires_prescription INTEGER NOT NULL DEFAULT 0,
              rating_avg REAL NOT NULL DEFAULT 5.0,
              review_count INTEGER NOT NULL DEFAULT 0,
              image_url TEXT,
              active INTEGER NOT NULL DEFAULT 1,
              featured INTEGER NOT NULL DEFAULT 0,
              origin TEXT NOT NULL DEFAULT 'seed',
              created_at INTEGER NOT NULL,
              updated_at INTEGER NOT NULL
            )
            """
        )
        cursor.execute(
            """
            CREATE TABLE IF NOT EXISTS internal_pricing (
              product_id TEXT PRIMARY KEY,
              register_price REAL,
              register_cost REAL,
              goodlife_price REAL,
              pharmaplus_price REAL,
              system_price REAL NOT NULL,
              in_store_list_price REAL NOT NULL,
              band_uplift REAL,
              indicative_margin_pct REAL,
              margin_risk INTEGER NOT NULL DEFAULT 0,
              source TEXT NOT NULL,
              guidance_note TEXT NOT NULL,
              FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
            )
            """
        )
        cursor.execute(
            'CREATE INDEX IF NOT EXISTS idx_products_active_cat ON products(active, category)'
        )
        cursor.execute('CREATE INDEX IF NOT EXISTS idx_products_name ON products(name)')
        cursor.execute('CREATE INDEX IF NOT EXISTS idx_products_brand ON products(brand)')
        cursor.execute('CREATE INDEX IF NOT EXISTS idx_products_origin ON products(origin)')
        cursor.execute(
            'CREATE INDEX IF NOT EXISTS idx_pricing_margin_risk ON internal_pricing(margin_risk)'
        )
