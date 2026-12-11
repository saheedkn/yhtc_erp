frappe.ui.form.on("Item", {
    refresh(frm) {
        if (frm.is_new() || !frm.fields_dict.custom_ledger_html) return;

        const wrapper = frm.fields_dict.custom_ledger_html.$wrapper;
        wrapper.addClass("yht-item-ledger");
        wrapper.html('<div class="text-muted text-center">Loading Stock Ledger...</div>');

        frappe.call({
            method: "yhtc_erp.api.item_ledger.get_item_ledger",
            args: { item_code: frm.doc.name },

            callback(r) {
                if (r.exc || !r.message) {
                    wrapper.html('<div class="text-danger">Unable to load Ledger.</div>');
                    return;
                }

                const data = r.message;
                const transactions = data.transactions || [];

                const esc = value =>
                    frappe.utils.escape_html(String(value ?? "-"));

                const qty = value =>
                    Number(value || 0).toLocaleString(undefined, {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 3
                    });

                const money = value =>
                    Number(value || 0).toLocaleString(undefined, {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2
                    });

                const uom = frm.doc.stock_uom || "";
                const qtyWithUom = value =>
                    `${qty(value)}${uom ? " " + esc(uom) : ""}`;

                const summary = [
                    ["Opening Quantity", qtyWithUom(data.opening_stock)],
                    ["Total Quantity In", qtyWithUom(data.total_in)],
                    ["Total Quantity Out", qtyWithUom(data.total_out)],
                    ["Balance Quantity", qtyWithUom(data.balance_stock)],
                    ["Incoming Rate (SAR)", data.incoming_rate == null ? "-" : money(data.incoming_rate)],
                    ["Outgoing Rate (SAR)", data.outgoing_rate == null ? "-" : money(data.outgoing_rate)],
                    ["Average Cost (SAR)", money(data.average_cost)]
                ];

                let html = `
                <style>
                    .yht-item-ledger { width:100%; }

                    .yht-item-ledger .ledger-layout {
                        display:grid;
                        grid-template-columns:minmax(0,3.4fr) minmax(230px,1fr);
                        gap:14px;
                        align-items:start;
                    }

                    .yht-item-ledger .ledger-panel,
                    .yht-item-ledger .summary-panel {
                        background:var(--card-bg);
                        border:1px solid var(--border-color);
                        border-radius:9px;
                        padding:12px;
                        min-width:0;
                    }

                    .yht-item-ledger .ledger-title,
                    .yht-item-ledger .summary-title {
                        font-size:16px;
                        font-weight:700;
                        margin:4px 0 14px;
                    }

                    .yht-item-ledger .ledger-filters {
                        display:grid;
                        grid-template-columns:180px minmax(200px,1fr);
                        gap:10px;
                        margin-bottom:12px;
                    }

                    .yht-item-ledger .filter-label {
                        display:block;
                        font-weight:600;
                        margin-bottom:5px;
                    }

                    .yht-item-ledger .ledger-table-wrap {
                        width:100%;
                        max-height:560px;
                        overflow:auto;
                        border:1px solid var(--border-color);
                        border-radius:7px;
                    }

                    .yht-item-ledger table {
                        width:100%;
                        table-layout:auto;
                        margin:0;
                        font-size:13px;
                    }

                    .yht-item-ledger th,
                    .yht-item-ledger td {
                        white-space:normal !important;
                        overflow-wrap:anywhere;
                        vertical-align:middle;
                        padding:9px 8px !important;
                        font-weight:400 !important;
                    }

                    .yht-item-ledger thead th {
                        font-weight:700 !important;
                        position:sticky;
                        top:0;
                        z-index:5;
                        background:var(--subtle-fg);
                    }

                    .yht-item-ledger .numeric {
                        text-align:right;
                        white-space:nowrap !important;
                    }

                    .yht-item-ledger .voucher-link {
                        color:var(--primary);
                        text-decoration:underline;
                        cursor:pointer;
                        font-weight:400;
                    }

                    .yht-item-ledger .summary-list {
                        border:1px solid var(--border-color);
                        border-radius:7px;
                        overflow:hidden;
                    }

                    .yht-item-ledger .summary-row {
    display:flex;
    justify-content:space-between;
    align-items:center;
    gap:8px;
    padding:13px 11px;
    margin-bottom:7px;
    border:1px solid transparent;
    border-radius:8px;
    font-size:14px;
}
.yht-item-ledger .summary-row > span:first-child {
    font-weight:600;
}
.yht-item-ledger .summary-row {
    background:var(--card-bg);
    border-color:var(--border-color);
    color:var(--text-color);
}

.yht-item-ledger .summary-row:nth-child(4) {
    background:#ede7f6;
    border-color:#b39ddb;
    color:#512da8;
}

.yht-item-ledger .summary-row .summary-value {
    font-weight:700;
    text-align:right;
    white-space:nowrap;
    color:inherit;
}

.yht-item-ledger .summary-row:last-child {
                        border-bottom:0;
                    }

                    .yht-item-ledger .summary-value {
                        font-weight:700;
                        text-align:right;
                        white-space:nowrap;
                    }

                    @media(max-width:900px) {
                        .yht-item-ledger .ledger-layout {
                            grid-template-columns:1fr;
                        }
                    }

                    @media(max-width:600px) {
                        .yht-item-ledger .ledger-filters {
                            grid-template-columns:1fr;
                        }
                    }
                </style>

                <div class="ledger-layout">
                    <section class="ledger-panel">
                        <div class="ledger-title">Stock Ledger Transactions</div>

                        <div class="ledger-filters">
                            <div>
                                <label class="filter-label">Party Type</label>
                                <select class="form-control party-type">
                                    <option value="All">All</option>
                                    <option value="Customer">Customer</option>
                                    <option value="Supplier">Supplier</option>
                                </select>
                            </div>
                            <div>
                                <label class="filter-label">Party Selection</label>
                                <select class="form-control party-selection" disabled>
                                    <option value="">Select Customer / Supplier</option>
                                </select>
                            </div>
                        </div>

                        <div class="ledger-table-wrap">
                            <table class="table table-bordered table-hover">
                                <thead>
                                    <tr>
                                        <th>Date</th>
                                        <th>Transaction Type</th>
                                        <th>Voucher No.</th>
                                        <th>Party</th>
                                        <th>Warehouse</th>
                                        <th class="numeric">Qty (In)</th>
                                        <th class="numeric">Qty (Out)</th>
                                        <th class="numeric">Rate (SAR)</th>
                                    </tr>
                                </thead>
                                <tbody class="ledger-body"></tbody>
                            </table>
                        </div>
                        <div class="text-muted ledger-count" style="margin-top:8px;"></div>
                    </section>

                    <aside class="summary-panel">
                        <div class="summary-title">Summary</div>
                        <div class="summary-list">
                            ${summary.map(([label, value]) => `
                                <div class="summary-row">
                                    <span>${esc(label)}</span>
                                    <span class="summary-value">${esc(value)}</span>
                                </div>
                            `).join("")}
                        </div>
                    </aside>
                </div>
                `;

                wrapper.html(html);

                let selectedPartyType = "All";
                let selectedParty = "";

                function renderRows() {
                    const rows = transactions.filter(row => {
                        if (selectedPartyType !== "All" &&
                            row.party_type !== selectedPartyType) {
                            return false;
                        }

                        if (selectedParty && row.party_id !== selectedParty) {
                            return false;
                        }

                        return true;
                    });

                    const body = rows.map(row => {
                        const date = row.date
                            ? frappe.datetime.str_to_user(row.date)
                            : "";

                        return `
                            <tr>
                                <td>${esc(date)}</td>
                                <td>${esc(row.transaction_type)}</td>
                                <td>
                                    <a href="#"
                                       class="voucher-link"
                                       data-doctype="${esc(row.transaction_type)}"
                                       data-name="${esc(row.voucher_no)}">
                                        ${esc(row.voucher_no)}
                                    </a>
                                </td>
                                <td>${esc(row.party_or_account)}</td>
                                <td>${esc(row.warehouse)}</td>
                                <td class="numeric">${qty(row.qty_in)}</td>
                                <td class="numeric">${qty(row.qty_out)}</td>
                                <td class="numeric">${row.rate == null ? "-" : money(row.rate)}</td>
                            </tr>
                        `;
                    }).join("");

                    wrapper.find(".ledger-body").html(
                        body || '<tr><td colspan="8" class="text-center text-muted">No transactions found</td></tr>'
                    );

                    wrapper.find(".ledger-count").text(
                        rows.length + " transactions"
                    );
                }

                wrapper.off(".yhtPartyLedger");

                wrapper.on("change.yhtPartyLedger", ".party-type", function() {
                    selectedPartyType = this.value;
                    selectedParty = "";

                    const partySelect = wrapper.find(".party-selection");

                    partySelect.html(
                        '<option value="">Select Customer / Supplier</option>'
                    );

                    if (selectedPartyType === "All") {
                        partySelect.prop("disabled", true);
                        renderRows();
                        return;
                    }

                    partySelect.prop("disabled", true);

                    frappe.call({
                        method: "yhtc_erp.api.item_ledger.get_party_options",
                        args: { party_type: selectedPartyType },
                        callback(res) {
                            const options = res.message || [];

                            partySelect.html(
                                '<option value="">All ' + esc(selectedPartyType) + 's</option>' +
                                options.map(p =>
                                    `<option value="${esc(p.value)}">${esc(p.label)}</option>`
                                ).join("")
                            );

                            partySelect.prop("disabled", false);
                        }
                    });

                    renderRows();
                });

                wrapper.on("change.yhtPartyLedger", ".party-selection", function() {
                    selectedParty = this.value;
                    renderRows();
                });

                wrapper.on("click.yhtPartyLedger", ".voucher-link", function(e) {
                    e.preventDefault();

                    const doctype = this.dataset.doctype;
                    const name = this.dataset.name;

                    if (doctype && name) {
                        frappe.set_route("Form", doctype, name);
                    }
                });

                renderRows();
            }
        });
    }
});
