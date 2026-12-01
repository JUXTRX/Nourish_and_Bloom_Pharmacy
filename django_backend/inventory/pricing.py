"""Python port of Nourish & Bloom KES price positioning, rounding, and 20% margin checks."""
import math
import re
import secrets
import time


def sanitize_text(value: str, max_len: int = 240) -> str:
    cleaned = re.sub(r'[\u0000-\u001F\u007F<>]', '', str(value or '')).strip()
    return cleaned[:max_len]


def generate_safe_id(prefix: str = 'sku') -> str:
    safe_prefix = re.sub(r'[^a-zA-Z0-9_-]', '', prefix) or 'sku'
    return f'{safe_prefix}_{int(time.time() * 1000)}_{secrets.token_hex(4)}'


def get_market_uplift(register_price: float) -> float:
    if register_price <= 650:
        return 1.385
    if register_price <= 1184:
        return 1.39
    if register_price <= 2261.5:
        return 1.293
    return 1.169


def round_system_price(raw_kes: float, ceiling: float | None = None) -> int:
    price = max(1.0, raw_kes)
    if price < 100:
        step = 1
    elif price < 1000:
        step = 5
    else:
        step = 10

    if ceiling is not None and ceiling > 0:
        capped = min(price, ceiling)
        return max(1, int(math.floor(capped / step) * step))
    return max(1, int(round(price / step) * step))


def compute_in_store_list_price(system_price: float) -> int:
    if system_price <= 0:
        return 0
    return int(math.ceil(system_price / 0.9))


def compute_nourish_price_positioning(
    *,
    register_price: float | None = None,
    register_cost: float | None = None,
    goodlife_price: float | None = None,
    pharmaplus_price: float | None = None,
    fallback_price: float | None = None,
) -> dict:
    has_gl = goodlife_price is not None and goodlife_price > 0
    has_pp = pharmaplus_price is not None and pharmaplus_price > 0
    has_reg = register_price is not None and register_price > 0
    has_cost = register_cost is not None and register_cost > 0

    system_price: int
    source: str
    guidance_note: str
    band_uplift: float | None = None

    if has_gl and has_pp:
        gl = float(goodlife_price)
        pp = float(pharmaplus_price)
        if pp < gl:
            target = max(pp, gl * 0.98)
            system_price = max(int(math.ceil(pp)), round_system_price(target, gl))
            source = 'both_checked'
            guidance_note = (
                'Both checked: priced 1-3% under GoodLife and never under Pharmaplus.'
            )
        else:
            system_price = round_system_price(gl, gl)
            source = 'both_checked'
            guidance_note = (
                'Both checked: matched GoodLife (Pharmaplus is at or above GoodLife).'
            )
    elif has_gl:
        gl = float(goodlife_price)
        system_price = round_system_price(gl * 0.97, gl)
        source = 'goodlife_only'
        guidance_note = 'GoodLife only: positioned 3% below GoodLife.'
    elif has_pp:
        pp = float(pharmaplus_price)
        system_price = round_system_price(pp, pp)
        source = 'pharmaplus_only'
        guidance_note = 'Pharmaplus only: matched Pharmaplus ceiling.'
    elif has_reg:
        reg = float(register_price)
        band_uplift = get_market_uplift(reg)
        est = reg * band_uplift * 0.97
        min_margin_floor = float(register_cost) / 0.8 if has_cost else 0.0
        target = max(est, min_margin_floor)
        system_price = round_system_price(target)
        source = 'estimate'
        guidance_note = (
            f'Estimate: chain price x {band_uplift} less 3% (20% margin floor applied). '
            'Register cost is modelled, not invoiced.'
        )
    else:
        base = float(fallback_price) if (fallback_price and fallback_price > 0) else 500.0
        system_price = round_system_price(base)
        source = 'estimate'
        guidance_note = 'Direct catalog entry; register cost is modelled, not invoiced.'

    in_store_list_price = compute_in_store_list_price(system_price)
    indicative_margin_pct: float | None = None
    margin_risk = False

    if has_cost and system_price > 0:
        margin = ((system_price - float(register_cost)) / system_price) * 100.0
        indicative_margin_pct = round(margin, 1)
        margin_risk = margin < 20.0

    return {
        'registerPrice': register_price,
        'registerCost': register_cost,
        'goodlifePrice': goodlife_price,
        'pharmaplusPrice': pharmaplus_price,
        'systemPrice': system_price,
        'inStoreListPrice': in_store_list_price,
        'bandUplift': band_uplift,
        'indicativeMarginPct': indicative_margin_pct,
        'marginRisk': margin_risk,
        'source': source,
        'guidanceNote': guidance_note,
    }
