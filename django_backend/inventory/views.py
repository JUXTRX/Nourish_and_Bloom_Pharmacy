"""
Django REST API views matching `src/services/inventoryApiService.ts`.
Public routes query only `Product` and never serialize `InternalPricing` fields;
admin routes require a verified Firebase admin ID token (`@require_admin`).
"""
import json
import math
import re
import time

from django.db import transaction
from django.db.models import Case, F, IntegerField, Q, Value, When
from django.http import JsonResponse
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_GET, require_http_methods

from .auth import require_admin, require_firebase_user
from .models import VALID_CATEGORIES, InternalPricing, Product
from .pricing import (
    compute_nourish_price_positioning,
    generate_safe_id,
    sanitize_text,
)

ID_PATTERN = re.compile(r'^[a-zA-Z0-9_-]{1,128}$')

CATEGORY_FALLBACK_IMAGES = {
    'beauty': '/src/assets/images/cat_beauty_serum_1796024928820.jpg',
    'medication': '/src/assets/images/cat_medication_relief_1796024928991.jpg',
    'kids': '/src/assets/images/cat_kids_vitamins_1796024928733.jpg',
    'supplements': '/src/assets/images/cat_supplements_botanical_1796024929336.jpg',
    'prescription': '/src/assets/images/cat_prescription_care_1796024930517.jpg',
}


def _parse_json_body(request):
    """Safely decodes JSON request bodies, returning None on malformed payloads."""
    try:
        return json.loads(request.body.decode('utf-8') or '{}')
    except Exception:
        return None


@require_GET
def health(request):
    """Lightweight liveness check reporting active SQLite product count."""
    return JsonResponse(
        {
            'ok': True,
            'storage': 'django-sqlite',
            'activeProducts': Product.objects.filter(active=True).count(),
        }
    )


@require_GET
def public_inventory(request):
    category = (request.GET.get('category') or 'all').strip()
    q = (request.GET.get('q') or '').strip()
    try:
        page_size = min(60, max(1, int(request.GET.get('pageSize') or 12)))
    except ValueError:
        page_size = 12
    try:
        requested_page = max(1, int(request.GET.get('page') or 1))
    except ValueError:
        requested_page = 1

    qs = Product.objects.filter(active=True)
    if category != 'all' and category in VALID_CATEGORIES:
        qs = qs.filter(category=category)

    if q:
        qs = qs.filter(
            Q(name__icontains=q)
            | Q(brand__icontains=q)
            | Q(dosage_or_size__icontains=q)
            | Q(description__icontains=q)
        )

    total = qs.count()
    total_pages = max(1, math.ceil(total / page_size))
    page = min(requested_page, total_pages)
    offset = (page - 1) * page_size

    rows = qs.order_by('-featured', 'created_at')[offset : offset + page_size]
    return JsonResponse(
        {
            'products': [p.to_public_dict() for p in rows],
            'total': total,
            'page': page,
            'pageSize': page_size,
            'totalPages': total_pages,
        }
    )


@require_GET
def public_autocomplete(request):
    q = (request.GET.get('q') or '').strip()
    if not q:
        return JsonResponse({'items': []})

    qs = (
        Product.objects.filter(active=True)
        .filter(
            Q(name__icontains=q)
            | Q(brand__icontains=q)
            | Q(dosage_or_size__icontains=q)
            | Q(category__icontains=q)
        )
        .annotate(
            prefix_rank=Case(
                When(name__istartswith=q, then=Value(0)),
                default=Value(1),
                output_field=IntegerField(),
            )
        )
        .order_by('prefix_rank', '-featured', 'name')[:6]
    )
    return JsonResponse({'items': [p.to_public_dict() for p in qs]})


@require_GET
def public_rx(request):
    q = (request.GET.get('q') or '').strip()
    qs = Product.objects.filter(active=True, requires_prescription=True)
    if q:
        qs = qs.filter(Q(name__icontains=q) | Q(brand__icontains=q))
    rows = qs.order_by('-featured', 'name')[:100]
    return JsonResponse({'items': [p.to_public_dict() for p in rows]})


@csrf_exempt
@require_http_methods(['POST'])
@require_firebase_user
def decrement_stock(request):
    body = _parse_json_body(request)
    if body is None or not isinstance(body.get('items'), list):
        return JsonResponse({'error': 'Invalid request body.'}, status=400)

    sanitized = []
    for item in body['items'][:25]:
        if not isinstance(item, dict):
            continue
        pid = item.get('productId')
        qty = item.get('quantity')
        if (
            isinstance(pid, str)
            and ID_PATTERN.match(pid)
            and isinstance(qty, (int, float))
            and math.isfinite(qty)
            and qty > 0
        ):
            sanitized.append((pid, min(1000, round(qty))))

    now = int(time.time() * 1000)
    with transaction.atomic():
        for pid, qty in sanitized:
            prod = Product.objects.filter(id=pid).first()
            if prod:
                prod.stock = max(0, prod.stock - qty)
                prod.updated_at = now
                prod.save(update_fields=['stock', 'updated_at'])

    return JsonResponse({'ok': True, 'updated': len(sanitized)})


@require_GET
@require_admin
def admin_inventory(request):
    q = (request.GET.get('q') or '').strip()
    only_margin_risk = request.GET.get('onlyMarginRisk') == 'true'
    try:
        page_size = min(100, max(1, int(request.GET.get('pageSize') or 30)))
    except ValueError:
        page_size = 30
    try:
        requested_page = max(1, int(request.GET.get('page') or 1))
    except ValueError:
        requested_page = 1

    total_all = Product.objects.count()
    imported_count = Product.objects.filter(origin='import').count()
    low_stock_count = Product.objects.filter(stock__lte=15).count()
    margin_risk_count = InternalPricing.objects.filter(margin_risk=True).count()

    qs = Product.objects.all()
    if only_margin_risk:
        qs = qs.filter(internal_pricing__margin_risk=True)
    if q:
        qs = qs.filter(
            Q(name__icontains=q)
            | Q(brand__icontains=q)
            | Q(dosage_or_size__icontains=q)
        )

    total = qs.count()
    total_pages = max(1, math.ceil(total / page_size))
    page = min(requested_page, total_pages)
    offset = (page - 1) * page_size

    prod_rows = list(qs.order_by('-featured', '-created_at')[offset : offset + page_size])
    prod_ids = [p.id for p in prod_rows]
    pricing_rows = InternalPricing.objects.filter(product_id__in=prod_ids)
    pricing_map = {pr.product_id: pr.to_admin_dict() for pr in pricing_rows}

    return JsonResponse(
        {
            'products': [p.to_public_dict() for p in prod_rows],
            'pricingMap': pricing_map,
            'total': total,
            'totalAll': total_all,
            'importedCount': imported_count,
            'marginRiskCount': margin_risk_count,
            'lowStockCount': low_stock_count,
            'page': page,
            'pageSize': page_size,
            'totalPages': total_pages,
        }
    )


@csrf_exempt
@require_http_methods(['POST'])
@require_admin
def admin_create_item(request):
    body = _parse_json_body(request)
    if not body or not isinstance(body.get('name'), str) or len(body['name'].strip()) < 2:
        return JsonResponse({'error': 'Valid product name is required.'}, status=400)

    cat = body.get('category', 'medication')
    category = cat if cat in VALID_CATEGORIES else 'medication'
    raw_id = body.get('id')
    pid = (
        raw_id
        if isinstance(raw_id, str) and ID_PATTERN.match(raw_id)
        else generate_safe_id('prod')
    )

    clean_name = sanitize_text(body['name'], 120)
    clean_brand = sanitize_text(body.get('brand') or 'Nourish & Bloom', 80)
    clean_dosage = sanitize_text(body.get('dosageOrSize') or 'Standard Pack', 80)
    clean_desc = sanitize_text(
        body.get('description') or f'{clean_name} ({clean_dosage}) supplied by {clean_brand}.',
        1000,
    )
    clean_stock = max(0, min(100000, round(float(body.get('stock') or 0))))
    pricing = body.get('internalPricing') or compute_nourish_price_positioning(
        fallback_price=body.get('price')
    )
    now = int(time.time() * 1000)

    with transaction.atomic():
        prod, _ = Product.objects.update_or_create(
            id=pid,
            defaults={
                'name': clean_name,
                'brand': clean_brand,
                'category': category,
                'description': clean_desc,
                'dosage_or_size': clean_dosage,
                'price': float(pricing['systemPrice']),
                'stock': clean_stock,
                'requires_prescription': bool(
                    body.get('requiresPrescription') or category == 'prescription'
                ),
                'rating_avg': 5.0,
                'review_count': 0,
                'image_url': CATEGORY_FALLBACK_IMAGES.get(category),
                'active': True,
                'featured': False,
                'origin': 'manual',
                'created_at': now,
                'updated_at': now,
            },
        )
        InternalPricing.objects.update_or_create(
            product=prod,
            defaults={
                'register_price': pricing.get('registerPrice'),
                'register_cost': pricing.get('registerCost'),
                'goodlife_price': pricing.get('goodlifePrice'),
                'pharmaplus_price': pricing.get('pharmaplusPrice'),
                'system_price': float(pricing['systemPrice']),
                'in_store_list_price': float(pricing['inStoreListPrice']),
                'band_uplift': pricing.get('bandUplift'),
                'indicative_margin_pct': pricing.get('indicativeMarginPct'),
                'margin_risk': bool(pricing.get('marginRisk')),
                'source': str(pricing.get('source') or 'estimate'),
                'guidance_note': str(pricing.get('guidanceNote') or ''),
            },
        )

    return JsonResponse({'product': prod.to_public_dict()}, status=201)


@csrf_exempt
@require_http_methods(['POST'])
@require_admin
def admin_bulk_import(request):
    body = _parse_json_body(request)
    items = body.get('items') if isinstance(body, dict) else None
    if not isinstance(items, list) or len(items) == 0:
        return JsonResponse({'error': 'Import chunk must contain items.'}, status=400)
    if len(items) > 10000:
        return JsonResponse({'error': 'Chunk size exceeds 10,000 rows.'}, status=400)

    replace_existing = body.get('replaceExisting') is True
    now = int(time.time() * 1000)
    inserted = 0
    margin_risk_count = 0

    with transaction.atomic():
        if replace_existing:
            imported_ids = list(
                Product.objects.filter(origin='import').values_list('id', flat=True)
            )
            InternalPricing.objects.filter(product_id__in=imported_ids).delete()
            Product.objects.filter(origin='import').delete()

        prod_objs = []
        pricing_objs = []
        for raw in items:
            if not isinstance(raw, dict):
                continue
            raw_name = raw.get('name')
            if not isinstance(raw_name, str) or len(raw_name.strip()) < 2:
                continue

            cat = raw.get('category', 'medication')
            category = cat if cat in VALID_CATEGORIES else 'medication'
            raw_id = raw.get('id')
            pid = (
                raw_id
                if isinstance(raw_id, str) and ID_PATTERN.match(raw_id)
                else generate_safe_id('sku')
            )
            pricing = raw.get('internalPricing') or compute_nourish_price_positioning(
                fallback_price=raw.get('price')
            )
            if pricing.get('marginRisk'):
                margin_risk_count += 1

            clean_name = sanitize_text(raw_name, 120)
            clean_brand = sanitize_text(raw.get('brand') or 'Nourish & Bloom', 80)
            clean_dosage = sanitize_text(raw.get('dosageOrSize') or 'Standard Pack', 80)
            clean_desc = sanitize_text(
                raw.get('description')
                or f'{clean_name} ({clean_dosage}) supplied by {clean_brand}.',
                1000,
            )
            clean_stock = max(0, min(100000, round(float(raw.get('stock') or 0))))

            prod = Product(
                id=pid,
                name=clean_name,
                brand=clean_brand,
                category=category,
                description=clean_desc,
                dosage_or_size=clean_dosage,
                price=max(1.0, float(pricing.get('systemPrice') or raw.get('price') or 100)),
                stock=clean_stock,
                requires_prescription=bool(
                    raw.get('requiresPrescription') or category == 'prescription'
                ),
                rating_avg=5.0,
                review_count=0,
                image_url=CATEGORY_FALLBACK_IMAGES.get(category),
                active=True,
                featured=False,
                origin='import',
                created_at=now,
                updated_at=now,
            )
            prod_objs.append(prod)
            pricing_objs.append(
                InternalPricing(
                    product=prod,
                    register_price=pricing.get('registerPrice'),
                    register_cost=pricing.get('registerCost'),
                    goodlife_price=pricing.get('goodlifePrice'),
                    pharmaplus_price=pricing.get('pharmaplusPrice'),
                    system_price=float(pricing.get('systemPrice') or 100),
                    in_store_list_price=float(pricing.get('inStoreListPrice') or 112),
                    band_uplift=pricing.get('bandUplift'),
                    indicative_margin_pct=pricing.get('indicativeMarginPct'),
                    margin_risk=bool(pricing.get('marginRisk')),
                    source=str(pricing.get('source') or 'estimate'),
                    guidance_note=str(pricing.get('guidanceNote') or ''),
                )
            )
            inserted += 1

        # Upsert safely by removing any colliding IDs in this batch before bulk_create
        batch_ids = [p.id for p in prod_objs]
        if batch_ids:
            InternalPricing.objects.filter(product_id__in=batch_ids).delete()
            Product.objects.filter(id__in=batch_ids).delete()
            Product.objects.bulk_create(prod_objs, batch_size=1000)
            InternalPricing.objects.bulk_create(pricing_objs, batch_size=1000)

    return JsonResponse(
        {'ok': True, 'inserted': inserted, 'marginRiskCount': margin_risk_count}
    )


@csrf_exempt
@require_http_methods(['PATCH'])
@require_admin
def admin_adjust_stock(request, product_id: str):
    if not ID_PATTERN.match(product_id):
        return JsonResponse({'error': 'Invalid product ID.'}, status=400)
    body = _parse_json_body(request) or {}
    try:
        delta = float(body.get('delta', 0))
    except (TypeError, ValueError):
        return JsonResponse({'error': 'Invalid stock delta.'}, status=400)
    if not math.isfinite(delta):
        return JsonResponse({'error': 'Invalid stock delta.'}, status=400)

    prod = Product.objects.filter(id=product_id).first()
    if not prod:
        return JsonResponse({'error': 'Product not found.'}, status=404)

    prod.stock = max(0, min(100000, prod.stock + round(delta)))
    prod.updated_at = int(time.time() * 1000)
    prod.save(update_fields=['stock', 'updated_at'])
    return JsonResponse({'product': prod.to_public_dict()})


@csrf_exempt
@require_http_methods(['PATCH'])
@require_admin
def admin_toggle_visibility(request, product_id: str):
    if not ID_PATTERN.match(product_id):
        return JsonResponse({'error': 'Invalid product ID.'}, status=400)
    body = _parse_json_body(request) or {}
    prod = Product.objects.filter(id=product_id).first()
    if not prod:
        return JsonResponse({'error': 'Product not found.'}, status=404)

    if isinstance(body.get('active'), bool):
        prod.active = body['active']
    else:
        prod.active = not prod.active
    prod.updated_at = int(time.time() * 1000)
    prod.save(update_fields=['active', 'updated_at'])
    return JsonResponse({'product': prod.to_public_dict()})


@csrf_exempt
@require_http_methods(['DELETE'])
@require_admin
def admin_clear_bulk(request):
    with transaction.atomic():
        imported_ids = list(
            Product.objects.filter(origin='import').values_list('id', flat=True)
        )
        InternalPricing.objects.filter(product_id__in=imported_ids).delete()
        deleted, _ = Product.objects.filter(origin='import').delete()
    return JsonResponse({'ok': True, 'deleted': deleted})


@require_GET
@require_admin
def admin_export(request):
    rows = Product.objects.order_by('-featured', 'created_at')[:100000]
    return JsonResponse({'items': [p.to_public_dict() for p in rows]})
