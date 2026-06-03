from decimal import Decimal, InvalidOperation, ROUND_HALF_UP

PRICE_TOTAL = Decimal("10.0")
PRICE_PRECISION = Decimal("0.01")


def _to_decimal(value, field_name):
    try:
        number = Decimal(str(value))
    except (InvalidOperation, TypeError, ValueError) as exc:
        raise ValueError(f"{field_name} must be a valid number") from exc

    if number < 0:
        raise ValueError(f"{field_name} must be non-negative")

    return number


def _quantize(value):
    return value.quantize(PRICE_PRECISION, rounding=ROUND_HALF_UP)


def calculate_market_prices(yes_pool, no_pool):
    yes_pool_value = _to_decimal(yes_pool, "yes_pool")
    no_pool_value = _to_decimal(no_pool, "no_pool")
    total_pool = yes_pool_value + no_pool_value

    if total_pool == 0:
        yes_price = Decimal("5.00")
        no_price = Decimal("5.00")
    else:
        yes_ratio = yes_pool_value / total_pool
        yes_price = _quantize(yes_ratio * PRICE_TOTAL)
        no_price = PRICE_TOTAL - yes_price

    no_price = _quantize(no_price)
    yes_price = _quantize(PRICE_TOTAL - no_price)

    return {
        "yes_price": float(yes_price),
        "no_price": float(no_price),
    }


def build_priced_market_fields(yes_pool, no_pool):
    prices = calculate_market_prices(yes_pool, no_pool)
    return {
        "yes_pool": float(_to_decimal(yes_pool, "yes_pool")),
        "no_pool": float(_to_decimal(no_pool, "no_pool")),
        "yes_price": prices["yes_price"],
        "no_price": prices["no_price"],
    }
