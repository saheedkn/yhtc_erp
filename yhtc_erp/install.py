
import frappe
from frappe.custom.doctype.custom_field.custom_field import create_custom_fields


def create_item_ledger_fields():
    item_fields = [
        {
            "fieldname": "custom_ledger_tab",
            "label": "Ledger",
            "fieldtype": "Tab Break",
            "insert_after": "description"
        },
        {
            "fieldname": "custom_ledger_html",
            "label": "Stock Ledger",
            "fieldtype": "HTML",
            "insert_after": "custom_ledger_tab"
        }
    ]

    party_fields = {
        "Customer": [
            {
                "fieldname": "custom_party_ledger_tab",
                "label": "Ledger",
                "fieldtype": "Tab Break",
                "insert_after": "portal_users"
            },
            {
                "fieldname": "custom_party_ledger_html",
                "label": "Customer Ledger",
                "fieldtype": "HTML",
                "insert_after": "custom_party_ledger_tab"
            }
        ],
        "Supplier": [
            {
                "fieldname": "custom_party_ledger_tab",
                "label": "Ledger",
                "fieldtype": "Tab Break",
                "insert_after": "column_break_1mqv"
            },
            {
                "fieldname": "custom_party_ledger_html",
                "label": "Supplier Ledger",
                "fieldtype": "HTML",
                "insert_after": "custom_party_ledger_tab"
            }
        ],
        "Employee": [
            {
                "fieldname": "custom_party_ledger_tab",
                "label": "Ledger",
                "fieldtype": "Tab Break",
                "insert_after": "connections_tab"
            },
            {
                "fieldname": "custom_party_ledger_html",
                "label": "Employee Ledger",
                "fieldtype": "HTML",
                "insert_after": "custom_party_ledger_tab"
            }
        ],
        "Shareholder": [
            {
                "fieldname": "custom_party_ledger_tab",
                "label": "Ledger",
                "fieldtype": "Tab Break",
                "insert_after": "contact_list"
            },
            {
                "fieldname": "custom_party_ledger_html",
                "label": "Shareholder Ledger",
                "fieldtype": "HTML",
                "insert_after": "custom_party_ledger_tab"
            }
        ]
    }

    create_custom_fields({"Item": item_fields}, update=True)
    create_custom_fields(party_fields, update=True)

