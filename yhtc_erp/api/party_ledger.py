import frappe
from frappe import _


PARTY_DOCTYPES = {"Customer", "Supplier", "Employee", "Shareholder"}


def get_transaction_description(entry, party_type, cache):
    voucher_type = entry.voucher_type
    voucher_no = entry.voucher_no

    if party_type == "Customer" and voucher_type == "Sales Invoice":
        fieldname = "po_no"
    elif party_type == "Supplier" and voucher_type == "Purchase Invoice":
        fieldname = "bill_no"
    else:
        return ""

    key = (voucher_type, voucher_no)

    if key not in cache:
        cache[key] = frappe.db.get_value(
            voucher_type, voucher_no, fieldname
        ) or ""

    return cache[key]


def get_company_letterheads(companies):
    result = {}

    for company in companies:
        letter_head_name = frappe.db.get_value(
            "Company", company, "default_letter_head"
        )

        letter_head = {}
        if letter_head_name:
            letter_head = frappe.db.get_value(
                "Letter Head",
                letter_head_name,
                ["letter_head_name", "content", "footer", "image", "footer_image"],
                as_dict=True,
            ) or {}

        result[company] = {
            "name": letter_head_name or "",
            "title": letter_head.get("letter_head_name") or "",
            "content": letter_head.get("content") or "",
            "footer": letter_head.get("footer") or "",
            "image": letter_head.get("image") or "",
            "footer_image": letter_head.get("footer_image") or "",
        }

    return result


@frappe.whitelist()
def get_party_ledger(doctype, party):
    if doctype not in PARTY_DOCTYPES:
        frappe.throw(_("Invalid party type"))

    if not party:
        frappe.throw(_("Party is required"))

    if not frappe.db.exists(doctype, party):
        frappe.throw(_("Party not found"))

    if not frappe.has_permission(doctype, "read", party):
        frappe.throw(_("Not permitted"), frappe.PermissionError)

    entries = frappe.get_all(
        "GL Entry",
        filters={
            "party_type": doctype,
            "party": party,
            "is_cancelled": 0,
        },
        fields=[
            "name", "posting_date", "account", "voucher_type",
            "voucher_no", "debit", "credit", "remarks", "company",
        ],
        order_by="posting_date asc, creation asc, name asc",
        limit_page_length=0,
    )

    total_debit = 0
    total_credit = 0
    balance = 0
    description_cache = {}
    system_generated_cache = {}
    transactions = []

    for entry in entries:
        debit = entry.debit or 0
        credit = entry.credit or 0

        total_debit += debit
        total_credit += credit
        balance += debit - credit

        description = get_transaction_description(
            entry, doctype, description_cache
        )

        is_system_generated = False
        if entry.voucher_type == "Journal Entry":
            if entry.voucher_no not in system_generated_cache:
                system_generated_cache[entry.voucher_no] = (
                    frappe.db.get_value(
                        "Journal Entry",
                        entry.voucher_no,
                        "is_system_generated",
                    ) or 0
                )
            is_system_generated = bool(
                system_generated_cache[entry.voucher_no]
            )

        transactions.append({
            "date": entry.posting_date,
            "account": entry.account,
            "voucher_type": entry.voucher_type,
            "voucher_no": entry.voucher_no,
            "description": description,
            "remarks": entry.remarks or "",
            "is_system_generated": is_system_generated,
            "debit": debit,
            "credit": credit,
            "balance": balance,
            "company": entry.company,
        })

    transactions.reverse()

    companies = sorted({
        row["company"] for row in transactions if row.get("company")
    })

    return {
        "transactions": transactions,
        "total_debit": total_debit,
        "total_credit": total_credit,
        "closing_balance": balance,
        "total_entries": len(transactions),
        "company_letterheads": get_company_letterheads(companies),
    }
