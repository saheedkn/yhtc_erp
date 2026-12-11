import frappe
from frappe import _


def get_voucher_details(voucher_type, voucher_no, detail_no, item_code, warehouse):
    try:
        doc = frappe.get_doc(voucher_type, voucher_no)
    except Exception:
        return {}

    rows = doc.get("items") or []
    row = None

    if detail_no:
        row = next((r for r in rows if r.name == detail_no), None)

    if not row:
        candidates = [r for r in rows if r.get("item_code") == item_code]
        row = next(
            (
                r for r in candidates
                if r.get("warehouse") == warehouse
                or r.get("s_warehouse") == warehouse
                or r.get("t_warehouse") == warehouse
            ),
            candidates[0] if candidates else None
        )

    party = None
    party_type = None
    party_id = None

    if doc.get("supplier"):
        party_type = "Supplier"
        party_id = doc.get("supplier")
        party = (
            doc.get("supplier_name")
            or frappe.db.get_value("Supplier", party_id, "supplier_name")
            or party_id
        )

    elif doc.get("customer"):
        party_type = "Customer"
        party_id = doc.get("customer")
        party = (
            doc.get("customer_name")
            or frappe.db.get_value("Customer", party_id, "customer_name")
            or party_id
        )

    elif doc.get("party_name"):
        party = doc.get("party_name")

    rate = None
    account = None

    if row:
        if voucher_type == "Stock Entry":
            rate = row.get("basic_rate")
        else:
            rate = row.get("rate")

        account = (
            row.get("expense_account")
            or row.get("difference_account")
            or row.get("account")
            or doc.get("expense_account")
            or doc.get("difference_account")
        )

    is_opening = (
        doc.get("purpose") == "Opening Stock"
        or doc.get("is_opening") in ("Yes", 1, True)
    )

    return {
        "party": party,
        "party_type": party_type,
        "party_id": party_id,
        "account": account,
        "rate": rate,
        "is_opening": is_opening
    }


@frappe.whitelist()
def get_party_options(party_type):
    if party_type == "Customer":
        rows = frappe.get_all(
            "Customer",
            fields=["name", "customer_name"],
            order_by="customer_name asc",
            limit_page_length=0
        )
        return [
            {"value": r.name, "label": r.customer_name or r.name}
            for r in rows
        ]

    if party_type == "Supplier":
        rows = frappe.get_all(
            "Supplier",
            fields=["name", "supplier_name"],
            order_by="supplier_name asc",
            limit_page_length=0
        )
        return [
            {"value": r.name, "label": r.supplier_name or r.name}
            for r in rows
        ]

    return []


@frappe.whitelist()
def get_item_ledger(item_code):
    if not item_code:
        frappe.throw(_("Item is required"))

    if not frappe.has_permission("Item", "read", item_code):
        frappe.throw(_("Not permitted"), frappe.PermissionError)

    entries = frappe.get_all(
        "Stock Ledger Entry",
        filters={"item_code": item_code, "is_cancelled": 0},
        fields=[
            "posting_date", "posting_time", "creation",
            "voucher_type", "voucher_no", "voucher_detail_no",
            "actual_qty", "warehouse", "stock_value_difference"
        ],
        order_by="posting_date desc, posting_time desc, creation desc",
        limit_page_length=0
    )

    total_in = 0
    total_out = 0
    opening_stock = 0
    closing_value = 0
    last_purchase_rate = None
    last_selling_rate = None

    result = []
    cache = {}

    purchase_types = ("Purchase Receipt", "Purchase Invoice")
    selling_types = ("Sales Invoice", "Delivery Note")

    for entry in entries:
        qty = entry.actual_qty or 0
        value = entry.stock_value_difference or 0

        key = (
            entry.voucher_type,
            entry.voucher_no,
            entry.voucher_detail_no
        )

        if key not in cache:
            cache[key] = get_voucher_details(
                entry.voucher_type,
                entry.voucher_no,
                entry.voucher_detail_no,
                item_code,
                entry.warehouse
            )

        details = cache[key]
        is_opening = details.get("is_opening", False)
        rate = details.get("rate")

        closing_value += value

        if is_opening:
            opening_stock += qty
        elif qty > 0:
            total_in += qty
        elif qty < 0:
            total_out += abs(qty)

        if rate is not None:
            if last_purchase_rate is None and entry.voucher_type in purchase_types:
                last_purchase_rate = rate

            if last_selling_rate is None and entry.voucher_type in selling_types:
                last_selling_rate = rate

        result.append({
            "date": entry.posting_date,
            "voucher_no": entry.voucher_no,
            "transaction_type": entry.voucher_type,
            "party": details.get("party"),
            "party_type": details.get("party_type"),
            "party_id": details.get("party_id"),
            "party_or_account": details.get("party") or details.get("account"),
            "warehouse": entry.warehouse,
            "qty_in": max(qty, 0),
            "qty_out": abs(min(qty, 0)),
            "rate": rate
        })

    balance_stock = opening_stock + total_in - total_out

    average_cost = (
        closing_value / balance_stock
        if balance_stock else 0
    )

    return {
        "transactions": result,
        "opening_stock": opening_stock,
        "total_in": total_in,
        "total_out": total_out,
        "balance_stock": balance_stock,
        "incoming_rate": last_purchase_rate,
        "outgoing_rate": last_selling_rate,
        "average_cost": average_cost
    }
